/* R0 of the Rust plan, items 3, 4, 5, 6 and 10: the compiled engine on a page, served under the Desk's own policy and under that
   policy with 'wasm-unsafe-eval' (Ask 2), in Chromium; the same inline script in a jsdom window; and a binary padded to the whole
   engine's expected size, compiled at once on the main thread. A spike: run by hand, never by the suite.
     node test/spike/r0-page.mjs [padded.wasm]   (tools/wasm.mjs --pad 700000 writes engine-rs/target/pad.wasm) */
import { readFileSync, existsSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const headers = readFileSync(resolve(REPO, "public", "_headers"), "utf8");
const DESK_CSP = /Content-Security-Policy: (.*)/.exec(headers)[1].trim();
const WITH_WASM = DESK_CSP.replace("script-src 'self' 'unsafe-inline'", "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'");
const bin = readFileSync(resolve(REPO, "engine-rs", "pkg", "salt_engine.wasm"));
const padFile = process.argv[2] || resolve(REPO, "engine-rs", "target", "pad.wasm");
const pad = existsSync(padFile) ? readFileSync(padFile) : null;

/* the page's half of the loader, as the ENGINE block will carry it in R7: base64 in the page, decoded and compiled at once */
const script = (b64) => `
window.R0 = (function(){
  const out = {};
  try {
    const t0 = performance.now();
    const raw = atob(${JSON.stringify(b64)}), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const t1 = performance.now();
    const mod = new WebAssembly.Module(bytes);
    const t2 = performance.now();
    const e = new WebAssembly.Instance(mod, {}).exports;
    const t3 = performance.now();
    out.decodeMs = +(t1 - t0).toFixed(1); out.compileMs = +(t2 - t1).toFixed(1); out.instanceMs = +(t3 - t2).toFixed(1);
    if (e.salt_is_pinned) {
      const enc = new TextEncoder();
      const pinned = (code) => { const b = enc.encode(code), p = e.salt_alloc(b.length); new Uint8Array(e.memory.buffer, p, b.length).set(b); const r = e.salt_is_pinned(p, b.length); e.salt_free(p, b.length); return r === 1; };
      out.answers = ["CJ4-OKR", "CJ4-OKR-R", "CJ4-OKRX", "x"].map(pinned);
    }
    out.ok = true;
  } catch (err) { out.ok = false; out.error = String(err && err.message || err); }
  return out;
})();`;
const page = (b64) => `<!doctype html><meta charset="utf-8"><title>r0</title><script>${script(b64)}</script>`;

const results = {};
const server = createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  const which = u.searchParams.get("csp") === "wasm" ? WITH_WASM : DESK_CSP;
  const body = u.searchParams.get("pad") && pad ? page(pad.toString("base64")) : page(bin.toString("base64"));
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": which });
  res.end(body);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const ctx = await browser.newContext();
const p = await ctx.newPage();
const read = async (url) => { await p.goto(url); return p.evaluate(() => window.R0); };
results.deskPolicy = await read(base);
results.withWasmUnsafeEval = await read(base + "?csp=wasm");
if (pad) {
  const runs = [];
  for (let i = 0; i < 3; i++) runs.push(await read(base + "?csp=wasm&pad=1"));
  results.padded = { bytes: pad.length, base64: pad.toString("base64").length, runs };
  const cdp = await ctx.newCDPSession(p);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  results.paddedPhoneProfile = await read(base + "?csp=wasm&pad=1");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
}
/* item 4: the binary is in the page, so once the page is held offline nothing more is fetched; compiled again with the network cut */
await read(base + "?csp=wasm");
await ctx.setOffline(true);
results.offline = await p.evaluate(() => { try { return eval(document.scripts[0].textContent); } catch (e) { return { ok: false, error: String(e.message) }; } });
await ctx.setOffline(false);
await browser.close();
server.close();
/* item 5: jsdom, as openMaster opens the master */
const dom = new JSDOM(page(bin.toString("base64")), { runScripts: "dangerously" });
results.jsdom = dom.window.R0;
dom.window.close();
results.size = { binary: bin.length, base64: bin.toString("base64").length };
console.log(JSON.stringify(results, null, 1));
