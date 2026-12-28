/* A Desk installed on v1759 meets v1760: the same address first serves pgV, then pgW, each with its own _headers; and the way back. Read: which build runs, under which policy, what the console says. */
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const S = "/tmp/claude-0/s/256147073536/scratchpad"; let dir = process.argv[2] || S + "/pgV/public"; const next = process.argv[3] || S + "/pgW/public";
const headersOf = (d) => { const out = []; let cur = null; for (const l of fs.readFileSync(d + "/_headers", "utf8").split("\n")) { if (/^#|^\s*$/.test(l)) continue; if (/^\S/.test(l)) out.push(cur = { p: l.trim(), h: [] }); else { const i = l.indexOf(":"); cur.h.push([l.slice(0, i).trim(), l.slice(i + 1).trim()]); } } return out; };
const type = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const asked = new Map(); let down = false;
const srv = http.createServer((q, r) => { const u = new URL(q.url, "http://x"); if (down) { q.socket.destroy(); return; }
  if (u.pathname === "/queue/ping" || u.pathname === "/rev") { r.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }); return r.end(u.pathname === "/rev" ? fs.readFileSync(dir + "/rev.json") : '{"ok":true,"cloud":true,"writes":[]}'); }
  const f = u.pathname === "/" || u.pathname === "/desk" ? "/desk.html" : u.pathname, p = path.join(dir, f);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { asked.set(u.pathname, (asked.get(u.pathname) || 0) + 1); r.writeHead(404, { "content-type": "application/json" }); return r.end("{}"); }
  const h = {}; for (const b of headersOf(dir)) if (b.p === "/*" || b.p === u.pathname) for (const [k, v] of b.h) if (!/strict-transport/i.test(k)) h[k] = v;
  h["content-type"] = type[path.extname(p)] || "application/octet-stream"; r.writeHead(200, h); r.end(fs.readFileSync(p)); });
(async () => { await new Promise((k) => srv.listen(0, "127.0.0.1", k)); const at = "http://localhost:" + srv.address().port + "/";
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), page = await ctx.newPage(); const con = []; await ctx.addInitScript(() => { try { localStorage.setItem("salt-desk-theme", JSON.stringify({ mood: "slate", mode: "dark", at: "", who: "", due: false })); } catch {} });
  await ctx.addInitScript(() => { const W = window.WebAssembly, C = W.compile, M = W.Module, I = W.instantiate; window.__wasm = 0; const c = (f) => function (...a) { window.__wasm++; return f.apply(this, a); }; W.Instance = new Proxy(W.Instance, { construct(t, a) { window.__wasm++; return new t(...a); } }); W.instantiate = c(I); });
  page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) con.push(m.text().slice(0, 200)); }); page.on("pageerror", (e) => con.push("PAGE ERROR " + e.message.slice(0, 200)));
  let loads = 0; page.on("load", () => loads++);
  const state = async (say) => { const s = await page.evaluate(() => ({ build: window.SALT_BUILD_ID, v: typeof evolution !== "undefined" ? evolution[0].v : null, instances: window.__wasm, cloud: !!window.SALT_CLOUD, says: (document.querySelector("main") || document.body).textContent.replace(/\s+/g, " ").slice(0, 60), text: (document.querySelector(".sec.on") || document.body).textContent.replace(/\s+/g, " ").length, swept: !!(navigator.serviceWorker && navigator.serviceWorker.controller) })).catch((e) => ({ threw: e.message.slice(0, 160) }));
    const can = await page.evaluate(() => { try { new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); return "may compile"; } catch (e) { return "may not: " + e.message.slice(0, 60); } }).catch((e) => e.message.slice(0, 80));
    console.log(say.padEnd(58), JSON.stringify(s), "|", can, "| loads", loads, "| said", JSON.stringify(con.splice(0))); return s; };
  const wait = (ms) => new Promise((k) => setTimeout(k, ms));
  await page.goto(at); await wait(3500); await state("1 first open on the old build");
  await page.reload(); await wait(3000); await state("2 opened again, by the worker's cache");
  dir = next; let i = 0; const was = (await state("3 the new build is served; the page still open")).build;
  for (; i < 30; i++) { await wait(1000); const id = await page.evaluate(() => window.SALT_BUILD_ID).catch(() => null); if (id && id !== was) break; } await wait(3000);
  await state("4 left open for " + i + " s (it looks at rev.json by itself)");
  await page.reload(); await wait(3500); await state("5 opened again");
  await page.reload(); await wait(3500); await state("6 and once more");
  down = true; await page.reload().catch(() => {}); await wait(3500); await state("7 no signal"); down = false;
  /* one that was closed at the change: an old cache, opened fresh */
  await b.close(); srv.close(); console.log("roads it asked that are not here:", [...asked.keys()].slice(0, 14).join(" ")); })();
