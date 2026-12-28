/* test/engine-r2a.mjs (docs/plan-engine-rust.html): THE ENGINE IS CLOSED. Nothing under engine/ imports from
 * outside it, and nothing goes into the crate (engine-rs/) but its own source. The Floor, the band and what a figure is held to (floorFor, bandFor, leastFor,
 * heldFor, partnerResale), the book a later stage reads (withPending) and the vault check the fold makes (verifiedVaultRegistration) are each written once, in
 * engine-rs/src/port/held.rs and vault_check.rs; engine/held.mjs and engine/vault-check.mjs ask for them, and src/drafter.js and src/vault-pair.js hand
 * those on.
 *   A1  every import under engine/ names a file in engine/, but the three that load the wasm binary, each named: node:fs in
 *       wasm-binary.node.mjs, the binary itself in wasm-binary.worker.mjs and the package's own alias in wasm.mjs. Each of the crate's modules has its
 *       face, which imports the loader and nothing else, but position.mjs, which hands on engine/names.mjs, and apply.mjs, which tells the engine's own
 *       mint and sort from a caller's. The crate has no dependency, no build script, and no file read into it that is not a module of its own
 *   A2  the drafter's seven names and vault-pair's check are the engine's own functions, not copies
 *   A3  there is no second copy: nothing in src/, stmt/, tools/ or engine/ defines any of the seven or the check, and the crate defines each in one place
 *       (klToday aside: src/statement.js and book_inputs.rs have their own of that name, of an instant handed to them)
 *   A4  with no day named, heldFor reads today off the engine's one clock: set before a partner's friend day his -R keeps the
 *       Floor, set on it his -R is held to the friend price; klToday is that day in Kuala Lumpur
 * Every assertion is red under its own mutation (test/engine-r2a.mutations.json). Invented codes only. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const NAMES = ["floorFor", "bandFor", "leastFor", "klToday", "heldFor", "partnerResale", "withPending"], CHECK = "verifiedVaultRegistration";
/* the three imports that load the wasm binary: a host's own way to its bytes, never engine logic */
const OUTSIDE = ["wasm-binary.node.mjs: node:fs", "wasm-binary.worker.mjs: ../engine-rs/pkg/salt_engine.wasm", "wasm.mjs: #salt-engine-binary"];
/* a face for each module of the crate, and what it imports beside the loader */
const FACES = { apply: ["./rid.mjs", "./sort.mjs"], "book-inputs": [], expect: [], held: [], oneoff: [], pinned: [], position: ["./names.mjs"], pricing: [], rid: [],
  snapshot: [], sort: [], stages: [], "vault-check": [] };

/** Every file under a folder of the checkout that `kind` fits, by its path from there. */
export const under = (dir, kind = /\.m?js$/) => readdirSync(join(REPO, dir), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? (e.name === "node_modules" ? [] : under(dir + "/" + e.name, kind)) : kind.test(e.name) ? [dir + "/" + e.name] : [])).sort();
/** A file's code, JavaScript or Rust, with its comments out and its lines where they were. A string is stepped over whole: tools/designsync.mjs and its like
 *  write a comment's marks in theirs, and the code between two of those would go out of sight. */
export const code = (f) => readFileSync(join(REPO, f), "utf8")
  .replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`)|\/\*[\s\S]*?\*\/|(?<![\\:"'`])\/\/[^\n]*/g, (m, s) => s ?? m.replace(/[^\n]+/g, ""));

export async function run({ ok }) {
  /* A1 */
  const eng = join(REPO, "engine"), files = under("engine"), asks = {};
  for (const f of files) {
    const t = code(f);
    /* every static from, bare import and dynamic import, with or without spaces; a dynamic import of anything but a plain literal, a
       require( or a createRequire is outside by its form, since the scan cannot say where it leads */
    const specs = [...t.matchAll(/(?:^|[;\n])\s*(?:import|export)\b[\w\s{},*$]*?\bfrom\s*["']([^"']+)["']/g), ...t.matchAll(/(?:^|[;\n])\s*import\s*["']([^"']+)["']/g),
      ...t.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]);
    const forms = [...t.matchAll(/\bimport\s*\((?!\s*["'][^"']+["']\s*\))|\brequire\s*\(|\bcreateRequire\b/g)].map((m) => "(" + m[0].replace(/\s+/g, "") + ")");
    asks[f.slice("engine/".length)] = specs.concat(forms);
  }
  const outside = Object.entries(asks).flatMap(([f, specs]) => specs.filter((s) => !(s.startsWith("./") && dirname(resolve(eng, dirname(f), s)) === eng)).map((s) => f + ": " + s));
  ok(files.length >= 15 && J(outside.sort()) === J(OUTSIDE.slice().sort()),
    "A1: nothing under engine/ imports from outside it but the wasm binary's three loaders: " + J({ files: files.length, outside }));
  const { exported } = await import("../engine/wasm.mjs"), modules = [...new Set(exported().map((n) => n.split(".")[0]))].sort();
  const faces = Object.fromEntries(Object.entries(asks).filter(([, specs]) => specs.includes("./wasm.mjs")).map(([f, specs]) => [f.replace(/\.mjs$/, ""), specs.filter((s) => s !== "./wasm.mjs").sort()]));
  ok(J(modules) === J(Object.keys(FACES)) && J(faces) === J(FACES), "A1: each module of the crate has its face, which imports the loader and nothing but what is named beside it: "
    + J({ modules: modules.length, faces: Object.keys(faces).length, off: Object.entries(faces).filter(([m, specs]) => J(specs) !== J(FACES[m])) }));
  const rs = under("engine-rs/src", /\.rs$/), cargo = (f) => readFileSync(join(REPO, "engine-rs", f), "utf8");
  const taken = [...[...cargo("Cargo.toml").matchAll(/^\s*(\[[^\]\n]*dependencies[^\]\n]*\]|(?:build|links)\s*=.*)$/gm)].map((m) => "Cargo.toml: " + m[1]), ...(existsSync(join(REPO, "engine-rs", "build.rs")) ? ["build.rs"] : []),
    ...rs.flatMap((f) => [...code(f).matchAll(/\binclude(?:_str|_bytes)?\s*!|\b(?:option_)?env\s*!|\bextern\s+crate\b|\bpath\s*=\s*"[^"]*[\\/][^"]*"/g)].map((m) => f + ": " + m[0]))];
  const packages = [...cargo("Cargo.lock").matchAll(/^name = "([^"]+)"/gm)].map((m) => m[1]);
  ok(rs.length >= 40 && taken.length === 0 && J(packages) === J(["salt_engine"]), "A1: nothing goes into the crate but its own source, no dependency, no build script, no file of another's: " + J({ files: rs.length, taken, packages }));

  /* A5: what the translator gave the crate by construction and a hand can now forget (R9). A loop that counts its turns is stopped where it would never end
     (host::turn). A bare Region gives back all that was made inside it, so it stands only where the answer is a figure, a yes/no or nothing at all. And what a
     module keeps of its own would point, at the next call, at what the last one made: there are the two that apply.rs hands over whole (own), and no third */
  const port = rs.filter((f) => f.startsWith("engine-rs/src/port/")).map((f) => [f.split("/").pop(), code(f)]);
  const loops = port.flatMap(([f, t]) => [...t.matchAll(/^[ \t]*(?:'\w+: )?(?:while\s[^{]*|loop )\{\s*([^\n;]*;?)/gm)].map((m) => [f, m[1]])), endless = loops.filter(([, first]) => first !== "host::turn();");
  ok(loops.length >= 35 && endless.length === 0, "A5: every loop of the crate's modules counts its turns first, so one that would never end is stopped: " + J({ loops: loops.length, endless }));
  const heads = port.flatMap(([f, t]) => [...t.matchAll(/^[ \t]*(.*)\n\s*let _r = js::Region::new\(\);/gm)].map((m) => f + ": " + m[1]));
  const bare = heads.filter((h) => !/-> (?:f64|bool) \{$|: (?:pub )?fn \w+\([^)]*\) \{$/.test(h));
  ok(heads.length === port.reduce((n, [, t]) => n + t.split("Region").length - 1, 0) && heads.length >= 80 && J(bare) === J(["apply.rs: &|s| {", "stages.rs: last(&|x| {"]),
    "A5: a bare Region stands only where a figure, a yes/no or nothing is answered, the two closures beside it each a yes/no: " + J({ regions: heads.length, bare }));
  const keeps = port.flatMap(([f, t]) => [...t.matchAll(/\bstatic\s+mut\s+(\w+)|\b(thread_local|OnceCell|OnceLock|LazyCell|LazyLock|RefCell)\b/g)].map((m) => f + ": " + (m[1] || m[2])));
  ok(J(keeps) === J(["apply.rs: MOVE_OF__", "apply.rs: PLANNED__"]), "A5: no module keeps anything of its own from one call to the next but the two that are handed over whole: " + J(keeps));

  /* A2 */
  const H = await import("../engine/held.mjs"), DR = await import("../src/drafter.js");
  const VC = await import("../engine/vault-check.mjs"), VP = await import("../src/vault-pair.js");
  const same = NAMES.filter((n) => typeof H[n] === "function" && DR[n] === H[n]);
  ok(J(same) === J(NAMES) && typeof VC.verifiedVaultRegistration === "function" && VP.verifiedVaultRegistration === VC.verifiedVaultRegistration,
    "A2: the drafter's names and vault-pair's check are the engine's own functions: " + J({ same, vault: VP.verifiedVaultRegistration === VC.verifiedVaultRegistration }));

  /* A3 */
  const defs = new RegExp("(?:function\\s+|(?:const|let|var)\\s+)(" + NAMES.filter((n) => n !== "klToday").concat(CHECK).join("|") + ")\\b");
  const copies = ["src", "stmt", "tools", "engine"].flatMap((d) => under(d)).map((f) => [f, defs.exec(code(f))]).filter(([, m]) => m).map(([f, m]) => f + ": " + m[1]);
  ok(copies.length === 0, "A3: no second copy of the seven or the check in src/, stmt/, tools/ or engine/: " + J(copies));
  const plain = (n) => n.replace(/_/g, "").toLowerCase(), eight = new Set([...NAMES, CHECK].map(plain));   /* Rust's own way with a name is held_for */
  const written = rs.flatMap((f) => [...code(f).matchAll(/\b(?:fn|let|const|static)\s+(?:mut\s+)?(\w+)/g)].filter((m) => eight.has(plain(m[1]))).map((m) => f.split("/").pop() + ": " + m[1])).sort();
  ok(J(written) === J([...NAMES.map((n) => "held.rs: " + n), "vault_check.rs: " + CHECK, "book_inputs.rs: klToday"].sort()), "A3: the crate defines each of them in one place, and klToday once more, of an instant handed to it: " + J(written));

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
