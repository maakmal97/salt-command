/* S1 1.12: A COLD DESK, OPENED ON THE BUILT FILE (24 Sep 2026, H12; split 02 Dec 2026, build speed fix 5a).
 *
 * The read on load ran on a line where cloudMode() is always false: the BUILT desk learns it is the cloud desk inside the
 * ping's answer (qInit; build patch P3 until 08 Dec 2026), which lands after the boot has finished. So a cold open read
 * neither the orders nor the drafts, and a cold open on desk#orders, which is where the banner sends him, drew the laptop's
 * card. And ordDraw recounted Today below its own early return, so a read with Site orders off screen never reached the rail.
 * DRIVEN ON THE BUILT FILE, as the phone loads it: openMaster refuses every fetch, so its master never hears the ping.
 *
 * Each cold open is most of a minute, so the three opens the section made one after another are three sections (S1 1.12a,
 * b and c), each opening its own desk through this one fixture, so they run in separate shards. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const order112 = { id: "p1", u: "abcd-efgh", code: "CC9-OKR", product: "salt", qty: 2, total: 200, delivery: 0, paid: 0, moved: 0,
  status: "placed", mode: "collect", at: "2026-09-24T02:00:00.000Z", history: [], msgs: [] };

/* the built desk opened cold at desk#<hash>, holding the write key when one is given, and every path it asked for */
export async function cold(REPO, hash, key) {
  const { JSDOM, VirtualConsole } = await import("jsdom");
  const built112 = readFileSync(join(REPO, "public", "desk.html"), "utf8");
  const asked = [];
  const dom = new JSDOM(built112, { url: "https://salt-command.example/desk#" + hash, runScripts: "dangerously", pretendToBeVisual: true,
    virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      const store = new Map(key ? [["saltWriteKey", key]] : []);
      const stub = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k), clear: () => store.clear(), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; } };
      Object.defineProperty(w, "localStorage", { value: stub, configurable: true });
      Object.defineProperty(w, "sessionStorage", { value: stub, configurable: true });
      w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
      w.scrollTo = () => {};
      w.HTMLCanvasElement.prototype.getContext = () => null;
      w.WebSocket = class { constructor(url, protocols) { this.url = String(url); this.protocols = protocols; this.readyState = 0; } send() {} close() { this.readyState = 3; } };
      w.fetch = async (path) => {
        const p = String(path); asked.push(p);
        const j = (b) => ({ ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) });
        if (p.startsWith("queue/ping")) return j({ ok: true, cloud: true });
        if (p === "orders") return j({ ok: true, orders: [order112] });
        if (p.startsWith("drafts")) return j({ ok: true, drafts: [], refused: [], clock: null });
        return { ok: false, status: 404, json: async () => ({ ok: false }), text: async () => "" };
      };
    } });
  const w = dom.window;
  for (let i = 0; i < 60 && !(w.SALT_CLOUD && (!key || asked.includes("orders"))); i++) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 100));
  return { w, asked };
}

export const badge = (w, s) => { const b = w.document.querySelector('.tab[data-s="' + s + '"] .navct:not(.navwait)'); return b ? b.textContent : ""; };
export const waitBadge = (w) => { const b = w.document.querySelector('.tab[data-s="money"] .navwait'); return b ? b.textContent : ""; };
