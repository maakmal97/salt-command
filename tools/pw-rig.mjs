/* tools/pw-rig.mjs: what the by-hand browser tools share (renderdiff, ledger-probe, maker-forms-geometry, perf-baseline), written once.
 *
 * Playwright is not a dependency of this repo: it is loaded from the Salt DS tool environment, or from SALT_PW (the `.ds-sync/node_modules`
 * folder of a salt-ds checkout, which a worktree must name, since its own parent folder holds none). Never run by CI. */
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** the node_modules folder Playwright is read from */
export const PW_ROOT = process.env.SALT_PW || resolve(REPO, "..", "salt-ds", ".ds-sync", "node_modules");

/** Playwright's chromium, read from `root` (throws when there is none there) */
export const loadChromium = (root = PW_ROOT) => createRequire(join(root, "x.js"))("playwright").chromium;

export const MIME = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".css": "text/css",
  ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".svg": "image/svg+xml" };

/** a static server for `root` on a spare port, `/` and `/desk` answering desk.html: {srv, port} */
export function serveDesk(root) {
  const srv = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p === "/" || p === "/desk") p = "/desk.html";
    const f = resolve(root, "." + p);
    if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": MIME[extname(f)] || "application/octet-stream" });
    res.end(readFileSync(f));
  });
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => ok({ srv, port: srv.address().port })));
}
