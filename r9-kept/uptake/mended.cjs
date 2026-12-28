/* A Desk whose engine the browser refuses (this version's page under the policy before it), then a version that opens. mended.cjs <refused public> <mended public> */
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const [bad, good] = process.argv.slice(2); let dir = bad;
const headersOf = (d) => { const out = []; let cur = null; for (const l of fs.readFileSync(d + "/_headers", "utf8").split("\n")) { if (/^#|^\s*$/.test(l)) continue; if (/^\S/.test(l)) out.push(cur = { p: l.trim(), h: [] }); else { const i = l.indexOf(":"); cur.h.push([l.slice(0, i).trim(), l.slice(i + 1).trim()]); } } return out; };
const type = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const srv = http.createServer((q, r) => { const u = new URL(q.url, "http://x");
  if (u.pathname === "/queue/ping" || u.pathname === "/rev") { r.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }); return r.end(u.pathname === "/rev" ? fs.readFileSync(dir + "/rev.json") : '{"ok":true,"cloud":true,"writes":[]}'); }
  const f = u.pathname === "/" || u.pathname === "/desk" ? "/desk.html" : u.pathname, p = path.join(dir, f);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404, { "content-type": "application/json" }); return r.end("{}"); }
  const h = {}; for (const b of headersOf(dir)) if (b.p === "/*" || b.p === u.pathname) for (const [k, v] of b.h) if (!/strict-transport/i.test(k)) h[k] = v;
  h["content-type"] = type[path.extname(p)] || "application/octet-stream"; r.writeHead(200, h); r.end(fs.readFileSync(p)); });
const wait = (ms) => new Promise((k) => setTimeout(k, ms));
(async () => { await new Promise((k) => srv.listen(0, "127.0.0.1", k)); const at = "http://localhost:" + srv.address().port + "/", b = await chromium.launch();
  for (const how of ["left open", "closed, then opened after it is mended"]) { dir = bad;
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); let page = await ctx.newPage(), loads = 0; const count = (p) => p.on("load", () => loads++); count(page);
    const says = async (p) => p.evaluate(() => ({ id: window.SALT_BUILD_ID, v: (document.getElementById("deskcol") || { dataset: {} }).dataset.ambVersion || null, says: document.body.innerText.trim().replace(/\s+/g, " ").slice(0, 70) })).catch((e) => ({ err: e.message.slice(0, 60) }));
    await page.goto(at); await wait(3000); const first = await says(page); await page.reload(); await wait(12500); const second = await says(page), stood = loads;
    if (how !== "left open") { await page.close(); }
    dir = good; const t = Date.now();
    if (how !== "left open") { page = await ctx.newPage(); count(page); await page.goto(at).catch(() => {}); }
    let now = null; for (;;) { now = await says(page); if ((now.id && now.id !== first.id) || Date.now() - t > 45000) break; await wait(100); }
    const took = ((Date.now() - t) / 1000).toFixed(1); await wait(2500); console.log(how, JSON.stringify({ first, second, loadsWhileRefused: stood, now: await says(page), took: took + " s" })); await ctx.close(); }
  await b.close(); srv.close(); })();
