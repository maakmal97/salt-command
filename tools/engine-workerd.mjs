#!/usr/bin/env node
/* tools/engine-workerd.mjs: THE ENGINE ASKED INSIDE CLOUDFLARE'S OWN RUNTIME (docs/plan-engine-rust.html, R4). The suite runs in Node and the engine lives in
 * workerd, and the two are not one: on 27 Dec 2026 one logarithm in ten was found to end in another digit there. So the recorded calls (the CORPUS of
 * tools/engine-fuzz.mjs) are made again in workerd, the one wrangler brings, by the modules and the binary the Worker itself imports, at both and
 * strict. Nothing leaves this machine and nothing live is bound.
 *
 *   node tools/engine-workerd.mjs             the committed calls, on the frozen book, and four thousand figures only a runtime can say
 *   node tools/engine-workerd.mjs <folder>    and those a recorded run kept (tools/engine-record.mjs), up to sixty of each export */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, posix, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CORPUS, FUNCTIONS, LAW, MODULES, TAKES, plain, recorded, roundOf, values } from "./engine-fuzz.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/* the module that asks: the fuzz's own reading of a recorded call, word for word, and one batch of them a request */
const ASKING = () => `${MODULES.map((m, i) => `import * as m${i} from "./engine/${m}.mjs";`).join("\n")}
import * as rules from "./engine/rules.mjs";
import * as W from "./engine/wasm.mjs";
const mods = { rules, ${MODULES.map((m, i) => `${JSON.stringify(m)}: m${i}`).join(", ")} }, load = async (m) => mods[m];
const LAW = ${JSON.stringify(LAW)}, TAKES = ${JSON.stringify(TAKES)}, FUNCTIONS = { ${Object.entries(FUNCTIONS).map(([k, f]) => `${k}: ${f}`).join(", ")} };
const plain = ${plain};
${values}
${recorded}
${roundOf}
let named = null;
export default { async fetch(request) {
  const { book, name, texts } = await request.json(), said = { calls: 0, refused: 0, faults: [] };
  globalThis.SALT_ENGINE = "both"; globalThis.SALT_ENGINE_STRICT = "1";
  if (book) { named = await roundOf(book); return Response.json({ exports: W.registered.size, runtime: navigator.userAgent }); }
  for (const text of texts) {
    said.calls++;
    try { W.registered.get(name).fn(...recorded(name, text, named, mods)); } catch (e) { const why = String(e && e.message); if (/^engine\\b/.test(why)) said.faults.push(why.slice(0, 400)); else said.refused++; }
  }
  return Response.json({ ...said, compared: W.shadowed().compared });
} };
`;

/** Every call of `all` (an export's name to its recorded texts) made in workerd at both, strict: how many, how many were refused by both
 *  engines alike, how many were compared, and every one that differed or was not compared. */
export async function inWorkerd(all, book) {
  const dir = mkdtempSync(resolve(tmpdir(), "salt-workerd-")), parts = new Map([["asking.mjs", ASKING()]]);
  /* the engine's own files as they stand, each under its own name, so an import finds what it names; the binary's by the Workers' condition */
  const bring = (name) => {
    if (parts.has(name)) return;
    if (name.endsWith(".wasm")) { parts.set(name, readFileSync(resolve(REPO, name))); return; }
    const text = readFileSync(resolve(REPO, name), "utf8").replaceAll('"#salt-engine-binary"', '"./wasm-binary.worker.mjs"');
    parts.set(name, text);
    for (const m of text.matchAll(/^import [^\n]*?from "(\.[^"]+)";/gm)) bring(posix.join(posix.dirname(name), m[1]));
  };
  for (const m of parts.get("asking.mjs").matchAll(/^import [^\n]*?from "\.\/([^"]+)";/gm)) bring(m[1]);
  for (const [name, body] of parts) { mkdirSync(dirname(resolve(dir, name)), { recursive: true }); writeFileSync(resolve(dir, name), body); }
  const listed = [...parts.keys()].map((n) => `(name = "${n}", ${n.endsWith(".wasm") ? "wasm" : "esModule"} = embed "${n}")`).join(", ");
  const day = /"compatibility_date":\s*"([\d-]+)"/.exec(readFileSync(resolve(REPO, "wrangler.jsonc"), "utf8"))[1];
  writeFileSync(resolve(dir, "config.capnp"), `using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = ( services = [ (name = "asking", worker = .asking) ], sockets = [ (name = "http", address = "127.0.0.1:0", http = (), service = "asking") ] );
const asking :Workerd.Worker = ( modules = [ ${listed} ], compatibilityDate = "${day}" );
`);
  const child = spawn(createRequire(import.meta.url)("workerd").default, ["serve", "--control-fd=3", resolve(dir, "config.capnp")], { stdio: ["ignore", "ignore", "pipe", "pipe"] });
  let complaint = "";
  child.stderr.on("data", (d) => { complaint += d; });
  try {
    const port = await new Promise((done, fail) => {
      let said = "";
      const late = setTimeout(() => fail(new Error("workerd did not start in 30 s: " + complaint.slice(0, 600))), 30000);
      child.on("error", fail);
      child.on("exit", (code) => fail(new Error(`workerd ended with ${code}: ${complaint.slice(0, 600)}`)));
      child.stdio[3].on("data", (d) => { said += d; for (const l of said.split("\n")) { let e; try { e = JSON.parse(l); } catch { continue; } if (e.event === "listen" && e.socket === "http") { clearTimeout(late); done(e.port); } } });
    });
    const ask = async (what) => { const r = await fetch(`http://127.0.0.1:${port}/`, { method: "POST", body: JSON.stringify(what) }), t = await r.text(); if (!r.ok) throw new Error(`workerd answered ${r.status}: ${t.slice(0, 200)} ${complaint.slice(0, 600)}`); return JSON.parse(t); };
    const out = { ...(await ask({ book })), calls: 0, refused: 0, compared: 0, faults: [] };
    for (const [name, texts] of Object.entries(all)) for (let i = 0; i < texts.length;) {
      const part = [];
      for (let size = 0; i < texts.length && (!part.length || size + texts[i].length < 4e6); size += texts[i++].length) part.push(texts[i]);
      const r = await ask({ name, texts: part });
      out.calls += r.calls; out.refused += r.refused; out.compared = r.compared; out.faults.push(...r.faults);
    }
    return out;
  } finally { child.removeAllListeners("exit"); child.kill(); rmSync(dir, { recursive: true, force: true }); }
}

/* THE FIGURES THE LANGUAGE LEAVES TO THE RUNTIME, a power and a logarithm, as four of the engine's exports take them: a thousand calls of each on
   sizes and prices at two places. The committed calls alone would not have shown the logarithm: none of them ends in that digit */
function figures() {
  let s = 20261227;
  const r = () => (s = (Math.imul(s, 0x41c64e6d) + 12345) >>> 0) / 2 ** 32, two = (a, b) => +(a + (b - a) * r()).toFixed(2), a = () => two(0.25, 40), sizes = () => [a(), a(), a()].sort((x, y) => x - y).map((q) => [q, two(1, 3)]);
  const many = (f) => Array.from({ length: 1000 }, () => JSON.stringify(f()));
  return { "pricing.bandPct": many(() => [two(60, 200), two(50, 80), two(80, 130), two(130, 220)]), "pricing.bandTop": many(() => [two(80, 130), two(50, 80), two(130, 220), two(-1, 1)]),
    "pricing.curveRate": many(() => [sizes(), a()]), "pricing.setMultiple": many(() => [a(), { points: sizes() }]) };
}
/** The committed calls and the figures above, with a recorded run's own where a folder is named. */
export function calls(folder, most = 60) {
  const all = JSON.parse(readFileSync(CORPUS, "utf8"));
  for (const [name, texts] of Object.entries(figures())) (all[name] ||= []).push(...texts);
  if (folder) for (const f of readdirSync(resolve(folder, "seeds"))) {
    const name = f.replace(/-[^-]*\.jsonl$/, ""), mine = all[name] ||= [];
    for (const l of readFileSync(resolve(folder, "seeds", f), "utf8").split("\n")) if (l && mine.length < most && !mine.includes(l)) mine.push(l);
  }
  return all;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const folder = process.argv[2];
  if (folder && !existsSync(resolve(folder, "seeds"))) { console.log(`${folder} holds no recorded calls`); process.exit(2); }
  const { FROZEN_BOOK } = await import("../test/frozen.mjs"), r = await inWorkerd(calls(folder), JSON.parse(readFileSync(FROZEN_BOOK, "utf8")));
  console.log(`${r.calls} recorded calls made again in ${r.runtime} at both, strict: ${r.compared} compared, ${r.refused} refused by both alike, ${r.faults.length} differ or were not compared`);
  for (const f of r.faults.slice(0, 20)) console.log("DIFF " + f);
  process.exit(r.faults.length || r.compared < r.calls ? 1 : 0);
}
