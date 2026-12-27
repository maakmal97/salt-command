/* tools/pw-rig.mjs: what the by-hand browser tools share (renderdiff, ledger-probe, maker-forms-geometry, perf-baseline), written once.
 *
 * Playwright is not a dependency of this repo. It is read from SALT_PW when that names a node_modules folder, and
 * otherwise by Node's ordinary resolution from this folder (a cloud session's own install, found through NODE_PATH).
 * Where neither holds one, loadChromium says so and names SALT_PW. Never run by CI. */
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** where Playwright is resolved from: SALT_PW's node_modules, or this folder for Node's ordinary resolution */
export const PW_ROOT = process.env.SALT_PW || dirname(fileURLToPath(import.meta.url));

/** Playwright's chromium, read from `root` (throws, naming SALT_PW, when there is none there) */
export const loadChromium = (root = PW_ROOT) => {
  try { return createRequire(join(root, "x.js"))("playwright").chromium; }
  catch (e) { throw new Error("no playwright " + (process.env.SALT_PW || root !== PW_ROOT ? "under " + root : "on this machine") + ": set SALT_PW to a node_modules folder that holds it"); }
};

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
