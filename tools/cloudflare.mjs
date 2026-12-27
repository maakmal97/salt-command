/* cloudflare.mjs: what every tool needs to reach Cloudflare from the laptop.
 *
 * IPV4 FIRST. Over IPv6 the laptop's route to Cloudflare can hang: wrangler gives up with "The
 * request to Cloudflare's API timed out", while
 * the same push looked up over IPv4 first goes straight through. Importing this module sets that
 * order for the tool's own fetch, and NODE_OPTIONS carries it into every wrangler the tool
 * starts, since no tool here hands a child its own env. The suite fails any tool that starts
 * wrangler or fetches the Worker without importing it.
 */
import dns from "node:dns";
import { spawnSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const FLAG = "--dns-result-order=ipv4first";
dns.setDefaultResultOrder("ipv4first");
if (!(process.env.NODE_OPTIONS || "").includes(FLAG))   // once, even when a tool starts a tool
  process.env.NODE_OPTIONS = ((process.env.NODE_OPTIONS || "") + " " + FLAG).trim();

/* WRANGLER'S OWN WORDS. A failed execFileSync says "Command failed: npx wrangler ...", which names
   the command and hides the cause. The cause is wrangler's [ERROR] line; with none, the old line.
   Wrangler colours that line even into a pipe, splitting "[ERROR]" with escape codes, so they go
   first. */
export function wranglerSaid(e) {
  const out = (String(e.stderr || "") + "\n" + String(e.stdout || "")).replace(/\x1b\[[0-9;]*m/g, "");
  const line = out.split(/\r?\n/).find((l) => l.includes("[ERROR]"));
  return line ? line.slice(line.indexOf("[ERROR]") + 7).trim() : String(e.message || e).split("\n")[0];
}

/* A LAPSED LOGIN IS TRIED ONCE MORE. Wrangler's login lasts an hour and renews on
   the next call; twice that day the renewal timed out on the first call after an idle spell, and
   a shell with no terminal hears only "set a CLOUDFLARE_API_TOKEN". Wrangler says it before it
   sends anything, so the same call again is safe, a write included. Nothing else is retried: a
   "fetch failed" can follow a write that landed. run is the call: spawnSync hands back its
   failure and execFileSync throws it, and either is read the same way. */
export function againIfLapsed(run) {
  const lapsed = (x) => /CLOUDFLARE_API_TOKEN/.test(String((x && x.stdout) || "") + String((x && x.stderr) || ""));
  let r;
  try { r = run(); } catch (e) { if (!lapsed(e)) throw e; return run(); }
  return r && r.status && lapsed(r) ? run() : r;
}

/* `npx wrangler <args>` from the repo root, a lapsed login tried once more: {code, out}, out being stdout and stderr together, trimmed. It prints
   that text, indented, unless `quiet`. The one runner of d1.mjs, drafts.mjs and source-flag.mjs; a code of null (no exit) is 1. */
export function wrangler(args, { quiet = false } = {}) {
  const r = againIfLapsed(() => spawnSync("npx", ["wrangler", ...args], { cwd: resolve(dirname(fileURLToPath(import.meta.url)), ".."), shell: true, encoding: "utf8" }));
  const out = ((r.stdout || "") + (r.stderr || "")).trim();
  if (!quiet && out) console.log(out.split("\n").map((l) => "        " + l).join("\n"));
  return { code: r.status === null ? 1 : r.status, out };
}

/* A LIST THAT FAILED IS NOT A LIST WITHOUT THE SECRET. push-key, vapid and
   stmt-setup mint and put a new secret when `wrangler secret list` does not name theirs, and a
   list that failed named nothing, so they went on: for VAPID the new pair silences every phone
   subscribed. The answer comes only from a list that came back; any other ending throws, in
   wrangler's own words. run is the spawnSync call, tried once more if the login lapsed. The names are read whole, so one that
   begins with another is not taken for it, and a list that is no list is a failure too. */
export const hasSecret = (name, run) => secretNames(run).includes(name);
export function secretNames(run) {
  const r = againIfLapsed(run);
  if (r && r.status === 0) {
    const out = String(r.stdout || "");
    let names = null;
    try { names = JSON.parse(out.slice(out.indexOf("["), out.lastIndexOf("]") + 1)).map((x) => x.name); } catch (e) { names = null; }
    if (names && names.every((n) => typeof n === "string")) return names;
    throw new Error("wrangler's list of secrets did not read as one");
  }
  const why = (r && r.error && r.error.message) || "wrangler secret list exited " + (r && r.status);
  throw new Error(wranglerSaid({ ...r, message: why }));
}
