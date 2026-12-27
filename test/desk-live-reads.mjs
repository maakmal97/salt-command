/* test/desk-live-reads.mjs: WHAT THE DESK'S SERVICE WORKER KEEPS, AND THAT IT IS NOTHING ELSE (27 Dec 2026).
 *
 * public/sw.js kept the first answer to any read its list of roads did not name, so an installed Desk drew the first restock dates, hushed
 * tips, calendar and quotes it ever read. It now names what it keeps, its own files, and leaves every other read to the network.
 * public/sw.js is run here as it ships, over a cache that keeps what it is given.
 *   L1  every road the Desk's Worker answers, read off its source, and every road the page fetches, is asked twice and answered by the network twice
 *   L2  a road nobody has written yet, and a word that merely begins or ends like a kept file's, is not kept either
 *   L3  the icons, the manifest and the chart library are still kept, so the Desk opens and draws with no signal; the live files beside them are not
 *   L4  the worker that takes over drops every cache but its own, so an answer an older one kept goes with it
 *   L5  as it takes over an open Desk, what was read through the old one is read again, and what was never read is not
 * Every assertion is red under its own mutation (test/desk-live-reads.mutations.json). */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const REPO = join(import.meta.dirname, ".."), J = JSON.stringify, ORIGIN = "https://salt-command.example";
const SW = () => readFileSync(join(REPO, "public", "sw.js"), "utf8");
const tick = () => new Promise((r) => setTimeout(r, 25));

/* public/sw.js as it ships, over caches that remember; `ask` answers "network" with the number of the answer, or null where a read is left to the browser */
export function desksw(stores = new Map()) {
  const L = {}, waits = [];
  const path = (r) => new URL(typeof r === "string" ? r : r.url, ORIGIN + "/").pathname;
  const open = async (name) => { if (!stores.has(name)) stores.set(name, new Map()); const s = stores.get(name);
    return { put: async (r, v) => { s.set(path(r), v); }, addAll: async (l) => { for (const x of l) s.set(path(x), { n: 0 }); } }; };
  let n = 0;
  const ctx = { URL, console, Promise,
    caches: { open, keys: async () => [...stores.keys()], delete: async (k) => stores.delete(k),
      match: async (r) => { for (const s of stores.values()) if (s.has(path(r))) return s.get(path(r)); return undefined; } },
    clients: { matchAll: async () => [] },
    self: { addEventListener: (t, f) => { L[t] = f; }, location: { origin: ORIGIN }, clients: { claim: async () => {} }, skipWaiting: async () => {} },
    fetch: async () => { const v = { n: ++n, status: 200, type: "basic", redirected: false, clone() { return v; } }; return v; } };
  vm.createContext(ctx); vm.runInContext(SW(), ctx);
  const fire = async (t) => { L[t]({ waitUntil: (p) => waits.push(p) }); await Promise.all(waits); };
  const ask = async (p, mode = "cors") => { let a = null;
    L.fetch({ request: { method: "GET", url: ORIGIN + p, mode }, respondWith: (x) => { a = x; }, waitUntil: (x) => waits.push(x) });
    const v = a ? await a : null; await new Promise((r) => setImmediate(r)); return v; };
  return { ask, fire, stores };
}
/* true where a second read of the road is answered from the cache */
export async function keeps(p, mode) { const s = desksw(), a = await s.ask(p, mode), b = await s.ask(p, mode); return !!a && !!b && a.n === b.n; }

/* every road the Worker's public handler names: whole, by its beginning, or by a pattern, each part a pattern leaves open filled in */
function roads() {
  const src = readFileSync(join(REPO, "src", "worker.js"), "utf8"), at = src.lastIndexOf("  async fetch(request, env, ctx) {"), h = src.slice(at).replace(/\/\*[\s\S]*?\*\//g, "");
  const whole = [...h.matchAll(/\bp === "(\/[^"]+)"/g)].map((x) => x[1]), under = [...h.matchAll(/p\.startsWith\("(\/[^"]+)"\)/g)].map((x) => x[1].replace(/\/?$/, "/x"));
  const shaped = [...h.matchAll(/\/\^((?:\\\/(?:[a-z-]+|\([a-z|-]+\)|\[\^\/\]\+|\(\[\^\/\]\+\)))+)\$\/\.(?:test|exec)\(p\)/g)].map((x) => x[1].replace(/\\\//g, "/").replace(/\(?\[\^\/\]\+\)?/g, "x").replace(/\(([a-z-]+)[a-z|-]*\)/g, "$1"));
  return { at, all: [...new Set([...whole, ...under, ...shaped])].filter((p) => !p.startsWith("/_internal")) };
}

export async function run({ ok }) {
  /* ---- L1 ---- */
  const { at, all } = roads(), master = readFileSync(process.env.SALT_MASTER || join(REPO, "master", "salt_command.html"), "utf8");
  const page = [...new Set([...master.matchAll(/\bfetch\('\/?([a-z][a-z/-]*)/g)].map((x) => "/" + x[1].replace(/\/$/, "/x")))];
  const kept = []; for (const p of new Set([...all, ...page])) if (await keeps(p)) kept.push(p);
  ok(at > 0 && all.length > 45 && ["/expected", "/hush", "/calendar", "/quotes", "/targets", "/plan", "/ledger", "/ledger/x", "/slips/x/x", "/drafts", "/look"].every((p) => all.includes(p)) && page.length > 15 && kept.length === 0,
    "L1 each of the " + all.length + " roads the Desk's Worker answers and the " + page.length + " its page reads is the network's every time: " + J(kept));
  /* ---- L2 ---- */
  const odd = []; for (const p of ["/a-road-of-tomorrow", "/icon-192.png/x", "/x/icon-192.png", "/icons", "/manifest", "/assetsx/a.js", "/desk", "/desk.html"]) if (await keeps(p)) odd.push(p);
  ok(odd.length === 0, "L2 a road not written yet, or one that only looks like a kept file, is not kept: " + J(odd));
  /* ---- L3 ---- */
  const files = [...readdirSync(join(REPO, "public"), { withFileTypes: true })].flatMap((d) => d.isDirectory() ? readdirSync(join(REPO, "public", d.name)).map((f) => "/" + d.name + "/" + f) : ["/" + d.name]);
  const LIVE = ["/_headers", "/desk.html", "/rev.json", "/sw.js"], lost = [], stuck = [];
  for (const f of files) if (await keeps(f)) { if (LIVE.includes(f)) stuck.push(f); } else if (!LIVE.includes(f)) lost.push(f);
  ok(files.length > 8 && files.includes("/assets/chart.umd.js") && lost.length === 0 && stuck.length === 0, "L3 every file the Desk ships is kept for a phone with no signal but the four that must be live: " + J([lost, stuck]));
  /* ---- L4 ---- */
  const old = new Map([["salt-shell-v14", new Map([["/hush", { n: "stale" }], ["/", { n: "old" }]])]]), S = desksw(old);
  await S.fire("install"); await S.fire("activate");
  ok(old.size === 1 && !old.has("salt-shell-v14") && !(await S.ask("/hush")) && [...old.values()][0].has("/"), "L4 taking over, it drops the cache that holds the stale answers and keeps its own shell: " + J([...old.keys()]));
  /* ---- L5 ---- */
  const { openMaster } = await import("../tools/payload.mjs");
  const turn = async (read) => {
    let took = null; const sent = [];
    const { w } = await openMaster(process.env.SALT_MASTER || undefined, { before: (win, st) => {
      st.set("saltWriteKey", "k");
      Object.defineProperty(win.navigator, "serviceWorker", { configurable: true, value: { addEventListener: (t, f) => { if (t === "controllerchange") took = f; }, getRegistration: async () => null, ready: new Promise(() => {}) } });
    } });
    try {
      w.fetch = async (p) => { sent.push(String(p).split("?")[0]); return { ok: false, status: 404, json: async () => ({}) }; };
      w.eval("window.SALT_CLOUD=true;qSyncState='server'"); await tick();
      if (read) { w.eval("CK_CAL=[];CK_CAL_TRIED=Date.now();MK_QUOTES_TRIED=true;"); }
      sent.length = 0; if (took) took(); await tick();
      return took ? sent.filter((p) => ["expected", "hush", "calendar", "quotes"].includes(p)).sort().join() : "no listener";
    } finally { w.close(); }
  };
  const both = [await turn(true), await turn(false)];
  ok(both[0] === "calendar,expected,hush,quotes" && both[1] === "expected,hush", "L5 as a new worker takes over an open Desk, what the old one answered is read again: " + J(both));
}
