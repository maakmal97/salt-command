/* payload.mjs: open the master in jsdom, for anything that needs to RUN the desk.
 *
 * WHAT IT WAS, AND WHY THE REST OF IT IS GONE (v387). This file used to build the phone
 * app's payload: it ran the master, called its phonePayload(), refused to write anything
 * that tripped phonePayloadLeaks(), and produced public/data.json. The app it fed is
 * retired on his instruction, and the desk is the sole and only cloud copy of this book,
 * so the payload had no reader and data.json was a second public copy of the position
 * with nobody looking at it.
 *
 * THE LEAK GATE WENT WITH IT, AND THAT IS A REDUCTION WORTH STATING PLAINLY.
 * phonePayloadLeaks() banned the leak_test vocabulary, every per-unit cost on the book and
 * every real name, and it earned its keep: the first payload ever built carried a real
 * name out of actions(), because `revealed` defaults to true since v217. It was the
 * difference between a code and a name on the open web FOR THE APP. It never guarded the
 * desk, which serves cost, margin and the whole P&L at the same public URL, so removing it
 * removes a gate on a road nobody travels rather than a gate on the book. With nothing left
 * to call it, the function itself was deleted from the master on 26 Sep 2026. phonePayload()
 * stays, names forced off while it builds, because tools/book.mjs openSnapshot files the D1
 * OPEN key from it.
 *
 * WHAT IS LEFT is openMaster(), which is the shared jsdom harness. tools/ledger.mjs reads
 * the ledger declarations out of the global scope through it, the suite runs the desk
 * through it, and two copies of it would drift.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
/* tools/jsdom-fast.mjs was retired on 04 Dec 2026: jsdom 31 clears its named-element cache only when a named element enters or leaves, as the patch
 * did, so it bought nothing (docs/JSDOM31.md, 6.1). */

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "..");
const DEFAULT_MASTER =
  resolve(REPO, "master", "salt_command.html");
const MASTER = process.env.SALT_MASTER || DEFAULT_MASTER;

/* OPEN THE MASTER IN A BROWSER THAT IS NOT A BROWSER. Exported because more than one thing
   needs the desk's own runtime: tools/ledger.mjs reads the ledger declarations straight out
   of the global scope, and the suite renders every part through it. Two copies of this
   harness would drift, and a build that priced a lot against a subtly different DOM is
   exactly the class of fault this repo keeps writing tests about. */
export const opened = new Set();   // every window opened here; the suite closes a section's when it ends
export async function openMaster(masterPath = MASTER, opts = {}) {
  const html = readFileSync(masterPath, "utf8");

  /* The desk expects a real document and a few browser APIs. Storage is stubbed rather
     than left to jsdom's, so nothing this build does can persist into a later run, and
     `fetch` is refused outright: a build must never reach the network to price a lot. */
  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    url: "http://localhost/",
    beforeParse(w) {
      const store = new Map();
      const stub = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
        clear: () => store.clear(),
        key: (i) => [...store.keys()][i] ?? null,
        get length() { return store.size; },
      };
      Object.defineProperty(w, "localStorage", { value: stub, configurable: true });
      Object.defineProperty(w, "sessionStorage", { value: stub, configurable: true });
      /* 19 Oct 2026 (F3): a tap leaves its charts, the rail's count and the table fades for after the paint, which a real browser has.
         A window opened here reads a part the moment switchTab returns, as every section was written to; { late: true } opens one as
         the browser does, for the section that tests the deferral (SALT_SYNC_DRAW, master/salt_command.html lateOn). */
      if (!opts.late) w.SALT_SYNC_DRAW = true;
      /* 11 Oct 2026, two themes: a window opens as a device that has chosen Night, the look every section was written against, so the
         choice sheet is not asked and nothing reads Tide's colours by accident. { fresh: true } leaves the store empty, a device's first
         open; { before(w, store) } runs once the stub is in place, to seed it or to wrap it. */
      if (!opts.fresh) store.set("salt-look", "night");
      if (opts.before) opts.before(w, store);
      w.fetch = () => Promise.reject(new Error("no network during a payload build"));
      if (!w.__liveFake) w.WebSocket = class { constructor(url, protocols) { this.url = String(url); this.protocols = protocols; this.readyState = 0; } send() {} close() { this.readyState = 3; } };
      w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() { }, removeListener() { }, addEventListener() { }, removeEventListener() { } }));
      w.scrollTo = () => { };
      w.HTMLCanvasElement.prototype.getContext = () => null;   // charts are not needed here
      /* 17 Dec 2026, the move to Ambient, the Desk (K2): the Desk's alerts are an Ambient sheet, a <dialog> that ambient.js opens with
         showModal() and shuts with close(). jsdom has neither, so a tap on the bell or a sheet's Close threw; these stand in as the
         browser's do (the open attribute, a close event), and a section that counts opens replaces showModal with its own. */
      const DP = w.HTMLDialogElement && w.HTMLDialogElement.prototype;
      /* K9 (his A9): the browser's confirm and prompt are the Desk's deskAsk sheets now. A sheet that asks is answered here, a microtask
         later, by the window's own confirm or prompt, so a section that answers a question by stubbing them still answers it, with the same
         words (the sheet's question), and an unstubbed jsdom answers no, as its confirm always did */
      const answer = (d) => w.queueMicrotask(() => {
        if (!d.isConnected || !d.hasAttribute("open")) return;
        const field = d.querySelector("#deskAskIn"), click = (k) => { const b = d.querySelector(`[data-ask="${k}"]`); if (b) b.click(); };
        if (field) { let v = null; try { v = w.prompt(d.deskQ); } catch (e) { v = null; } if (v == null) click("no"); else { field.value = String(v); click("yes"); } }
        else { let ok = false; try { ok = !!w.confirm(d.deskQ); } catch (e) { ok = false; } click(ok ? "yes" : "no"); }
      });
      if (DP && typeof DP.showModal !== "function") DP.showModal = function () { this.setAttribute("open", ""); if (this.classList.contains("deskask")) answer(this); };
      if (DP && typeof DP.show !== "function") DP.show = function () { this.setAttribute("open", ""); };
      if (DP && typeof DP.close !== "function") DP.close = function () { if (!this.hasAttribute("open")) return; this.removeAttribute("open"); this.dispatchEvent(new w.Event("close")); };
      /* v1022: the desk's time script arms a timer for the next theme, hours away, and a jsdom
         timer holds Node open, so a tool that never closes its window (stmt-publish) hung until
         Actions cancelled the job. A timer over a minute runs on an unref'd Node timer instead,
         cleared when the window closes; the desk's own short timers stay jsdom's. */
      const jsSet = w.setTimeout, jsClear = w.clearTimeout, long = new Map();
      let nextId = -1;
      w.setTimeout = function (fn, ms, ...args) {
        /* 14 Oct 2026: the desk's live clock re-arms each minute, so its timers are never over a minute; it marks them
           `background` (they only paint), and a background timer is unref'd the same way */
        if (!(Number(ms) > 60000) && !(fn && fn.background)) return jsSet.call(w, fn, ms, ...args);
        const id = nextId--;
        const h = setTimeout(() => { long.delete(id); typeof fn === "function" ? fn(...args) : w.eval(String(fn)); }, Number(ms));
        h.unref();
        long.set(id, h);
        return id;
      };
      w.clearTimeout = function (id) {
        if (long.has(id)) { clearTimeout(long.get(id)); long.delete(id); } else jsClear.call(w, id);
      };
      /* 17 Dec 2026, the move to Ambient, the Desk (K1): ambient.js writes a time's age again every 30 s (setInterval(ages, 30000)),
         which only paints, and a jsdom interval holds Node open as the v1022 timer did. An interval of 30 s or more runs on an unref'd
         Node interval, cleared with the window; the desk's own shorter intervals stay jsdom's. */
      const jsSetI = w.setInterval, jsClearI = w.clearInterval;
      w.setInterval = function (fn, ms, ...args) {
        if (!(Number(ms) >= 30000)) return jsSetI.call(w, fn, ms, ...args);
        const id = nextId--;
        const h = setInterval(() => { typeof fn === "function" ? fn(...args) : w.eval(String(fn)); }, Number(ms));
        h.unref();
        long.set(id, h);
        return id;
      };
      w.clearInterval = function (id) {
        if (long.has(id)) { clearInterval(long.get(id)); long.delete(id); } else jsClearI.call(w, id);
      };
      const close = w.close;
      w.close = function () { for (const h of long.values()) clearTimeout(h); long.clear(); return close.call(w); };
    },
  });

  const w = dom.window;
  opened.add(w);
  /* resolved with nothing, and the fallback cleared: resolved with the load event, the eight-second
     timer held the event, the event its window, and so a closed window for eight seconds (17 Sep 2026) */
  await new Promise((r) => {
    if (w.document.readyState === "complete") return r();
    const t = setTimeout(r, 8000);                        // never hang a build on a stray listener
    w.addEventListener("load", () => { clearTimeout(t); r(); });
  });
  return { dom, w };
}
