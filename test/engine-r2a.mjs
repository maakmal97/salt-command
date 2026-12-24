/* test/engine-r2a.mjs (docs/plan-engine-rust.html): THE ENGINE IS CLOSED. Nothing under engine/ imports from
 * outside it. The Floor, the band and what a figure is held to (floorFor, bandFor, leastFor, heldFor, partnerResale), the book a later stage
 * reads (withPending) and the vault check the fold makes (verifiedVaultRegistration) moved into engine/held.mjs and engine/vault-check.mjs;
 * src/drafter.js and src/vault-pair.js re-export them.
 *   A1  every import under engine/ names a file in engine/, but the three that load the wasm binary, each named: node:fs in
 *       wasm-binary.node.mjs, the binary itself in wasm-binary.worker.mjs and the package's own alias in wasm.mjs
 *   A2  the drafter's seven names and vault-pair's check are the engine's own functions, not copies
 *   A3  no second copy is left: nothing in src/, stmt/, tools/ or another engine/ file defines any of the seven (klToday aside: tools/make_statements.mjs has
 *       its own of that name, a day as a Date)
 *   A4  with no day named, heldFor reads today off the engine's one clock: set before a partner's friend day his -R keeps the
 *       Floor, set on it his -R is held to the friend price; klToday is that day in Kuala Lumpur
 * Every assertion is red under its own mutation (test/engine-r2a.mutations.json). Invented codes only. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const NAMES = ["floorFor", "bandFor", "leastFor", "klToday", "heldFor", "partnerResale", "withPending"];
/* the three imports that load the wasm binary: a host's own way to its bytes, never engine logic */
const OUTSIDE = ["wasm-binary.node.mjs: node:fs", "wasm-binary.worker.mjs: ../engine-rs/pkg/salt_engine.wasm", "wasm.mjs: #salt-engine-binary"];

export async function run({ ok }) {
  const code = (f) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");

  /* A1 */
  const eng = join(REPO, "engine");
  const files = readdirSync(eng).filter((f) => /\.m?js$/.test(f));
  const outside = [];
  for (const f of files) {
    const t = code(join(eng, f));
    /* every static from, bare import and dynamic import, with or without spaces; a dynamic import of anything but a plain literal, a
       require( or a createRequire is outside by its form, since the scan cannot say where it leads */
    const specs = [...t.matchAll(/(?:^|[;\n])\s*(?:import|export)\b[\w\s{},*$]*?\bfrom\s*["']([^"']+)["']/g), ...t.matchAll(/(?:^|[;\n])\s*import\s*["']([^"']+)["']/g),
      ...t.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]);
    const forms = [...t.matchAll(/\bimport\s*\((?!\s*["'][^"']+["']\s*\))|\brequire\s*\(|\bcreateRequire\b/g)].map((m) => "(" + m[0].replace(/\s+/g, "") + ")");
    specs.push(...forms);
    for (const s of specs) {
      const inside = s.startsWith("./") && dirname(resolve(eng, s)) === eng;
      if (!inside) outside.push(f + ": " + s);
    }
  }
  ok(files.length >= 15 && J(outside.sort()) === J(OUTSIDE.slice().sort()),
    "A1: nothing under engine/ imports from outside it but the wasm binary's three loaders: " + J({ files: files.length, outside }));

  /* A2 */
  const H = await import("../engine/held.mjs"), DR = await import("../src/drafter.js");
  const VC = await import("../engine/vault-check.mjs"), VP = await import("../src/vault-pair.js");
  const same = NAMES.filter((n) => typeof H[n] === "function" && DR[n] === H[n]);
  ok(J(same) === J(NAMES) && typeof VC.verifiedVaultRegistration === "function" && VP.verifiedVaultRegistration === VC.verifiedVaultRegistration,
    "A2: the drafter's names and vault-pair's check are the engine's own functions: " + J({ same, vault: VP.verifiedVaultRegistration === VC.verifiedVaultRegistration }));

  /* A3 */
  const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? (n === "node_modules" ? [] : walk(p)) : /\.(m?js)$/.test(n) ? [p] : []; });
  const defs = new RegExp("(?:function\\s+|(?:const|let|var)\\s+)(" + NAMES.filter((n) => n !== "klToday").concat(["verifiedVaultRegistration"]).join("|") + ")\\b");
  const copies = ["src", "stmt", "tools", "engine"].flatMap((d) => walk(join(REPO, d))).filter((f) => !/engine[\\/](held|vault-check)\.mjs$/.test(f)).filter((f) => defs.test(code(f))).map((f) => f.slice(REPO.length + 1) + ": " + code(f).match(defs)[1]);
  ok(copies.length === 0, "A3: no second copy of the moved functions in src/, stmt/, tools/ or another engine file: " + J(copies));

  /* A4: the fixture of test/partner-friend.mjs, cut to what heldFor reads: salt at COGS 60 a unit with a 20% share, so at 12.5 units the
     Floor is 900 and the Median 1,140; partner.friend from 2026-11-10 */
  const E = (await import("../engine/pricing.mjs")).default, PE = (await import("../engine/position.mjs")).default, RULES = (await import("../engine/rules.mjs")).default;
  const c = 60, cost = { prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
    lot: { qty: 12.5, total: c * 12.5, rate: c, date: "2026-11-20" }, quoteRate: c, repl: c, freightRate: 0, meanLot: 12.5, leak: null,
    costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 0, mean: 0 },
    costRule: { kind: "latestCogs" }, latest: { quote: c * 12.5, freight: 0, units: 12.5, rate: c }, nrs: { share: 0.2 } };
  const R0 = RULES.TIER_RULE.salt;
  const RULE = Object.assign({}, R0, { band: Object.assign({}, R0.band, { ceiling: Object.assign({}, R0.band.ceiling, { supplier: { units: 12.5, total: 800 } }) }) });
  const P = { LADDER: { ...RULES.LADDER }, floorTo: RULES.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: RULE, boardSizes: R0.rungs };
  const K = E.costStack(cost), sizes = [1, 12.5], PA = "CP1-ZED";
  const book = { sales: [], purchases: [], pricing: { byProduct: { salt: { stockCost: 60, floors: Object.fromEntries(sizes.map((q) => [String(q), { floor: E.floorTotal(q, K, P) }])),
      inputs: { cost, policy: P }, sizes, cards: { [PA]: sizes.map((q) => [q, E.quoteAt(q, K, P, "partner")]) }, partners: [PA], lift: { [PA]: "partner" } } } },
    state: { roster: [PA, PA + "-R"], partners: [PA], PRODUCTS: { salt: {} },
      REWARD: { stated: { salt: { margin: 500, associate: { margin: 470, r3Hurdle: 1.2, times: 10, since: "2026-10-20" }, partner: { since: "2026-11-01", friend: "2026-11-10" } } } } } };
  const at = (t) => { const was = PE.setNow(t); try { return { day: H.klToday(), held: H.heldFor(book, "salt", 12.5, PA + "-R") }; } finally { PE.setNow(was); } };
  const before = at("2026-11-09T15:00:00.000Z"), on = at("2026-11-09T16:30:00.000Z");   /* 23:00 and 00:30 in Kuala Lumpur */
  ok(before.day === "2026-11-09" && before.held && before.held.floor === 900 && !before.held.held
    && on.day === "2026-11-10" && on.held && on.held.floor === 1140 && on.held.held === "friend",
    "A4: with no day named heldFor reads today off the engine's clock: the Floor the evening before the friend day, the friend price after midnight in Kuala Lumpur: " + J({ before, on }));
}
