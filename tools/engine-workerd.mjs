#!/usr/bin/env node
/* tools/engine-workerd.mjs: THE ENGINE ASKED INSIDE CLOUDFLARE'S OWN RUNTIME (docs/engine-port/engine-rs.md, The proofs). The suite runs in Node and the engine
 * lives in workerd, and the two are not one. So the recorded calls (the CORPUS of tools/engine-fuzz.mjs) are made in workerd, the one wrangler brings, by the
 * modules and the binary the Worker itself imports, and what each did is held to what it does in Node. A power and a logarithm are the runtime's own, and
 * one logarithm in ten ends in another digit there (read 27 Dec 2026), so a figure may differ in its last places and in nothing else.
 * Nothing leaves this machine and nothing live is bound.
 *
 *   node tools/engine-workerd.mjs             the recorded calls, on the frozen book, and four thousand figures only a runtime can say */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, posix, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { CORPUS, FUNCTIONS, LAW, SCHEME, TAKES, TERMS, plain, recorded, roundOf, values } from "./engine-fuzz.mjs";
import { MODULES, REPO, apart, did, engineIn, fnOf, tell } from "./engine-sides.mjs";

/* what one recorded call did, and what it left of its arguments, as one text */
const said = (mods, named, name, text) => { const a = recorded(name, text, named, mods); return tell([did(() => fnOf(mods, name)(...a)), a], named.known); };
/* the module that asks: the fuzz's own reading of a recorded call, word for word, and one batch of them a request */
const ASKING = () => `${MODULES.map((m, i) => `import * as m${i} from "./engine/${m}.mjs";`).join("\n")}
import * as rules from "./engine/rules.mjs";
import { exported } from "./engine/wasm.mjs";
const mods = { rules, ${MODULES.map((m, i) => `${JSON.stringify(m)}: m${i}`).join(", ")} };
const LAW = ${JSON.stringify(LAW)}, TAKES = ${JSON.stringify(TAKES)}, SCHEME = ${JSON.stringify(SCHEME)}, TERMS = ${JSON.stringify(TERMS)}, FUNCTIONS = { ${Object.entries(FUNCTIONS).map(([k, f]) => `${k}: ${f}`).join(", ")} };
const plain = ${plain}, did = ${did}, said = ${said};
${[fnOf, tell, values, recorded, roundOf].join("\n")}
let named = null;
export default { async fetch(request) {
  const { book, name, texts } = await request.json();
  if (book) { named = roundOf(book, mods); mods.position.default.setNow(named.now); return Response.json({ exports: exported().length, runtime: navigator.userAgent }); }
  return Response.json(texts.map((text) => said(mods, named, name, text)));
} };
`;
/* two texts of one outcome, where a figure may part in its last places */
const FIGURE = /-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g;
const near = (a, b) => {
  if (a.replace(FIGURE, "#") !== b.replace(FIGURE, "#")) return false;
  const [x, y] = [a, b].map((t) => (t.match(FIGURE) || []).map(Number));
  return x.every((v, i) => Math.abs(v - y[i]) <= 1e-12 * Math.abs(v));
};

/** Every call of `all` (a function's name to its recorded texts) made in workerd and here: how many, how many were refused, how many parted in a figure's last
 *  places (`digits`), and every one that did otherwise. */
export async function inWorkerd(all, book, { limit = 120000 } = {}) {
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
  let back = () => {};
  try {
    const port = await new Promise((done, fail) => {
      let said = "";
      const late = setTimeout(() => fail(new Error("workerd did not start in 30 s: " + complaint.slice(0, 600))), 30000);
      child.on("error", fail);
      child.on("exit", (code) => fail(new Error(`workerd ended with ${code}: ${complaint.slice(0, 600)}`)));
      child.stdio[3].on("data", (d) => { said += d; for (const l of said.split("\n")) { let e; try { e = JSON.parse(l); } catch { continue; } if (e.event === "listen" && e.socket === "http") { clearTimeout(late); done(e.port); } } });
    });
    /* a call that never comes back is said by its function's name */
    const silent = (what) => { throw new Error(`workerd gave no answer in ${limit / 1000} s: ${what.name || "the book"}`); };
    const ask = async (what) => { const r = await fetch(`http://127.0.0.1:${port}/`, { method: "POST", body: JSON.stringify(what), signal: AbortSignal.timeout(limit) }).catch((e) => (e.name === "TimeoutError" ? silent(what) : Promise.reject(e))), t = await r.text(); if (!r.ok) throw new Error(`workerd answered ${r.status}: ${t.slice(0, 200)} ${complaint.slice(0, 600)}`); return JSON.parse(t); };
    const out = { ...(await ask({ book })), calls: 0, refused: 0, digits: 0, faults: [] }, mods = await engineIn(REPO), named = roundOf(book, mods), was = mods.position.default.setNow(named.now);
    back = () => mods.position.default.setNow(was);
    for (const [name, texts] of Object.entries(all)) for (let i = 0; i < texts.length;) {
      const part = [];
      for (let size = 0; i < texts.length && (!part.length || size + texts[i].length < 4e6); size += texts[i++].length) part.push(texts[i]);
      const there = await ask({ name, texts: part });
      part.forEach((text, k) => {
        const here = said(mods, named, name, text);
        out.calls++;
        if (here.startsWith('[{"threw"')) out.refused++;
        if (here === there[k]) return;
        if (near(here, there[k])) out.digits++; else out.faults.push(`${name}, ${apart(there[k], here, ["workerd", "Node"])}`);
      });
    }
    return out;
  } finally { back(); child.removeAllListeners("exit"); /* one that is still at a call hears nothing gentler */ child.kill("SIGKILL"); rmSync(dir, { recursive: true, force: true }); }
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
/** The recorded calls and the figures above. */
export function calls() {
  const all = JSON.parse(readFileSync(CORPUS, "utf8"));
  for (const [name, texts] of Object.entries(figures())) (all[name] ||= []).push(...texts);
  return all;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { FROZEN_BOOK } = await import("../test/frozen.mjs"), r = await inWorkerd(calls(), JSON.parse(readFileSync(FROZEN_BOOK, "utf8")));
  console.log(`${r.calls} calls made in ${r.runtime} and in Node: ${r.refused} refused, ${r.digits} with a figure that ends otherwise, ${r.faults.length} differ`);
  for (const f of r.faults.slice(0, 20)) console.log("DIFF " + f);
  process.exit(r.faults.length ? 1 : 0);
}
