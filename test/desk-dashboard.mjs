import { openMaster } from "../tools/payload.mjs";

/* The Desk is a dashboard. Every part is drawn with a fixture of everything that used to carry a control, every
   control on the page is pressed, and nothing may leave the page but the writes the Desk keeps: the vault's
   own writes, an alert and the waiting stamp (Salt Admin files a spot,
   so Spots to file carries no control). The recovery panel's Discard is the
   only road to /queue, and its post takes back and never adds. Salt Admin sets the restock date, and a post to
   /expected from any control is a stray. */
/* Four sections, each on its own window of this one fixture: every control pressed
   over the first half of the views, then the second (desk-dashboard-a and -b.mutations.json), the writes the Desk keeps
   (-kept) and the recovery panel (-recovery). */
async function open() {
  const swallow = () => { };
  process.on("unhandledRejection", swallow);
  const { w } = await openMaster();
  try {
    w.SALT_CLOUD = true;
    w.Element.prototype.scrollIntoView = () => { }; w.open = () => null; w.confirm = () => true; w.alert = () => { }; w.prompt = () => "";
    w.localStorage.setItem("saltWriteKey", "invented-dashboard-key-32-characters");
    const posts = [];
    const NOW = "2026-10-12T02:00:00.000Z";
    const base = { u: "abcd-efgh", code: "CC9-OKR", product: "salt", qty: 2, total: 200, delivery: 0, paid: 0, moved: 0, mode: "collect", history: [], msgs: [], payments: [] };
    const o = (x) => Object.assign({}, base, x);
    const orders = [
      o({ id: "n1", status: "placed", at: NOW }),
      o({ id: "n2", status: "placed", mode: "deliver", place: "Taman Rekaan", at: NOW }),
      o({ id: "a1", status: "acknowledged", at: NOW, paid: 50, moved: 1, msgs: [{ at: NOW, by: "customer", text: "can I collect after six" }], again: ["pay", "ack"] }),
      o({ id: "r1", status: "ready", at: NOW, moved: 2, delivery: 10, mode: "deliver" }),
      o({ id: "c1", status: "acknowledged", at: NOW, payments: [{ at: NOW, amount: 50, method: "transfer", claim: "waiting" }] }),
      o({ id: "p1", status: "placed", at: NOW, price: { state: "asked", proposed: 180 }, msgs: [{ at: NOW, by: "customer", text: "can it be 180" }] }),
      o({ id: "p2", status: "placed", at: NOW, price: { state: "offered", from: "accept", offer: { total: 210, until: "2099-01-01T00:00:00.000Z" } }, msgs: [{ at: NOW, by: "customer", text: "ok" }] }),
      o({ id: "d1", status: "done", at: NOW, paid: 200, moved: 2 }),
      o({ id: "x1", status: "declined", at: NOW }),
    ];
    const drafts = [
      { id: "d-1", status: "pending", collection: "sales", row: { customer: "CC9-OKR", qty: 2, total: 200, date: "2026-10-01", product: "salt" }, entry: { orderId: "n1", status: "Pending" }, flags: ["a flag"] },
      { id: "d-2", status: "pending", collection: "sales", row: { customer: "CC9-OKR", qty: 2, total: 200, date: "2026-10-01", product: "salt" }, entry: { orderId: "c1", status: "Payment", claim: true } },
    ];
    const refused = [{ id: "2026-10-01T00:00:00.000Z", why: "Invented refusal.", entry: { raw: "Invented entry" } }, { id: "fold:1", why: "A notice.", seenAt: NOW }];
    const answer = (body, status = 200) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
    let inFlight = 0;
    const waiters = [];
    const wake = () => { if (inFlight === 0 && waiters.length) for (const fn of waiters.splice(0)) fn(); };
    w.fetch = async (path, options = {}) => {
      inFlight++;
      try {
        path = String(path); const method = (options.method || "GET").toUpperCase();
        if (method !== "GET") {
          posts.push({ path, method, body: options.body || "", headers: options.headers || {}, in: ctl.where });
          if (path === "queue" && ctl.first401) { ctl.first401 = false; return answer({ ok: false }, 401); }
          return answer({ ok: true, revision: 1, entries: 1, droppedAts: [], sent: 0 });
        }
        if (path.startsWith("drafts")) return answer({ ok: true, drafts, refused, clock: null });
        if (path.startsWith("orders")) return answer({ ok: true, orders, claims: [{ kind: "account", id: "k1", u: "abcd-efgh", code: "CC9-OKR", amount: 100, state: "waiting", at: NOW }], threads: [{ u: "abcd-efgh", code: "CC9-OKR", msgs: [{ by: "customer", at: NOW, text: "hello" }] }], links: 0 });
        if (path === "expected") return answer({ ok: true, expected: {} });
        if (path === "bulletin") return answer({ ok: true, lines: ["A notice"] });
        if (path === "hush") return answer({ ok: true, hush: {} });
        if (path === "push/key") return answer({ key: "" });
        return answer({ ok: false }, 404);
      } finally {
        inFlight--;
        wake();
      }
    };
    const ctl = { where: "" };
    /* Event-driven settle: drains microtasks + immediate turns until all fetches settle (0 ms idle vs 40 ms fixed sleep) */
    const settle = async () => {
      const end = Date.now() + 10000;
      for (let still = 0; still < 2 && Date.now() < end; ) {
        if (inFlight > 0) {
          still = 0;
          await new Promise((r) => { waiters.push(r); setTimeout(r, 50); });
        } else {
          await new Promise((r) => setImmediate(r));
          still = inFlight === 0 ? still + 1 : 0;
        }
      }
      /* THE CHART WAITERS ARE LET GO. jsdom never fetches assets/chart.umd.js, so ensureChart's queue (chartWait)
         never flushes and every render adds its draws to it, each holding its canvas and, through the canvas, the whole part it
         was drawn in. On the map and ledger parts that is 61 MB a render, 1.25 GB over the second half of the views, which a
         shard's late heap takes over its 2 GB cap. No Chart is set in this file, so no waiter
         would ever run: emptying the queue changes nothing a check reads. */
      w.eval("if(chartWait)chartWait.length=0");
    };
    /* one entry this device holds and the Worker has not confirmed: the recovery panel offers it Discard alone (item 4 step D) */
    w.eval("qSyncState='server';qReceipts=new Set();qSentThrough=qSentAtLoad='2000-01-01T00:00:00.000Z';queue=" + JSON.stringify([
      { at: "2099-01-01T00:00:01.000Z", type: "LOSS", party: null, qty: 2, total: null, status: "unpaid", raw: "Self-use 2 units", payload: { mode: "loss", date: "2026-10-01", product: "salt", kg: 2, why: "other", note: "" } }])
      + ";applyOverlay();localStorage.setItem('saltQueue',JSON.stringify(queue));");

    /* the two reads the Desk keeps, so To do carries its waiting-on-the-site row and Spots to file its rows when they are drawn */
    await w.eval("apLoad(true)"); await w.eval("ordLoad(true)");
    return { w, D: w.document, posts, ctl, settle, done: () => { process.off("unhandledRejection", swallow); w.close(); } };
  } catch (e) {
    process.off("unhandledRejection", swallow); w.close();
    throw e;
  }
}

/* the views in two halves, a section each (the first takes the odd one), so every view is pressed by one of them */
export async function runControls({ ok }, half) {
  const f = await open();
  const { w, posts, ctl, settle } = f;
  try {
    /* ---- draw every part, with the fixture, and press every control that is not the recovery panel's ---- */
    /* WeakSet deduplicates persistent DOM nodes across parts so controls outside the active panel are not re-clicked 13x */
    const D = w.document;
    const allViews = JSON.parse(w.eval("JSON.stringify(VIEWS.map(function(v){return [v.id,[v.lead].concat(v.parts)];}))"));
    const cut = Math.ceil(allViews.length / 2), views = half ? allViews.slice(cut) : allViews.slice(0, cut);
    const which = views.map(([id]) => id).join(", ");
    const seen = []; const handlers = []; let pressed = 0;
    const clicked = new WeakSet();
    const sources = (el) => (el.getAttribute("onclick") || "") + " " + (typeof el.onclick === "function" ? el.onclick.name : "");
    for (const [, parts] of views) {
      for (const part of parts) {
        w.eval("switchTab(" + JSON.stringify(part) + ")");
        await settle();
        if (part === "inventory") { w.eval("expDraw();"); }
        const scope = D.body;
        const controls = [...scope.querySelectorAll("button, a[onclick], [onclick], summary")].filter((e) => !e.closest("#queueBox") && !e.closest(".rail") && !e.closest("#tabs") && !e.closest(".vnav"));
        for (const e of controls) {
          seen.push((e.textContent || "").trim().slice(0, 40));
          handlers.push(sources(e));
        }
        for (const e of controls) {
          if (e.disabled || !e.isConnected || clicked.has(e)) continue;
          clicked.add(e);
          ctl.where = part; pressed++;
          try { e.click(); } catch (err) { /* a handler that throws is not a post */ }
        }
        await settle();
      }
    }
    await settle();
    const forbidden = /^(expected|drafts\/|orders\/[^/]+\/(accept|handed|cash|received|notfound|again|offer|withdraw|restate|amend)|orders\/(?!waiting$)[^/]+$|claims\/[^/]+\/(received|notfound)|threads|bulletin|hush|bio|queue|inputs|draft-now)/;
    const allowed = /^(orders\/waiting|geo\/expand|push\/(subscribe|unsubscribe|send)|vault(\/.*)?)$/;
    const stray = posts.filter((p) => forbidden.test(p.path) || !allowed.test(p.path));
    ok(pressed > 20 && posts.every((p) => allowed.test(p.path)) && !stray.length,
      "pressing every control on every part of " + which + " posts only what the Desk keeps (" + pressed + " pressed): " + (JSON.stringify(stray.slice(0, 4)) || "none"));
    ok(JSON.parse(w.eval("JSON.stringify(queue.map(function(q){return q.at;}))")).join() === "2099-01-01T00:00:01.000Z"
      && JSON.parse(w.localStorage.getItem("saltQueue") || "[]").length === 1,
      "and no control adds to, removes from or rewrites the queue this device holds");
    const deny = /(fetch\(|sendBeacon|XMLHttpRequest|apDecide|apWithdraw|ordAct|ordSheetAct|bullPost|obsAct|hushPost|wbRecord|undoEntry|undoLast|bioSave|addParty|mapPlaceFromVault|tierSet|tierAcceptAll|driftSet|driftClear|partnerMake|redeemRebate|shQueueHouse|edSubmit|updQueue|ledNew|ledMenu|ledEdit|qFlush)/;
    ok(!handlers.some((s) => deny.test(s)),
      "no control on any part of " + which + " names a handler of the retired writes, or posts from its own markup: " + (handlers.find((s) => deny.test(s)) || "none"));
    const dead = ["#orderbtn", "#wbRec", "#apAdd", "#vsave", "#edSave", "#updGo", "#bullSet", "#bullClear", "button[data-ord]", "button[data-ap]", "button[data-wd]", "input[data-say]"].filter((s) => D.querySelector(s));
    ok(!dead.length, "and none of the retired controls is in the page with " + which + " drawn: " + (dead.join(", ") || "none"));
  } finally {
    f.done();
  }
}

export async function runKept({ ok }) {
  const f = await open();
  const { w, D, posts, ctl, settle } = f;
  try {
    /* ---- the writes the Desk keeps still work ---- */
    /* the restock date card is read only (the F4 section), and a post to /expected is a stray above */
    posts.length = 0;
    w.eval("ORD_TOLD=null;ORD_READ=true;AP_READ=true;ORD_AT=Date.now();AP_AT=Date.now();ordUnread='';apUnread='';ordNeedKey=false;apNeedKey=false;");
    await w.eval("ordTell()");
    ok(posts.some((p) => p.path === "orders/waiting" && JSON.parse(p.body).n >= 0),
      "the waiting stamp still goes to the site on a load: " + JSON.stringify(posts.map((p) => p.path)));
    /* the two reads the Desk keeps (no card draws them) fill what To do, the rail and Spots to file read, and post nothing of their own */
    posts.length = 0;
    await w.eval("apLoad(true)"); await w.eval("ordLoad(true)");
    const read = JSON.parse(w.eval("JSON.stringify([AP_DRAFTS.length, ORD_OPEN.length])"));
    ok(read.join() === "2,11" && posts.every((p) => p.path === "orders/waiting"),
      "the kept reads of the drafts and the orders fill what To do and Spots to file read, and post only the waiting stamp: " + JSON.stringify([read, posts.map((p) => p.path)]));
  } finally {
    f.done();
  }
}

export async function runRecovery({ ok }) {
  const f = await open();
  const { w, D, posts, ctl, settle } = f;
  try {
    /* ---- the recovery panel: Discard alone, and a Discard drops the entry
       from this device and sends nothing, so no write key is asked for either ---- */
    const loss = (at, kg) => ({ at, type: "LOSS", party: null, qty: kg, total: null, status: "unpaid", raw: "Self-use " + kg + " units", payload: { mode: "loss", date: "2026-10-01", product: "salt", kg, why: "other", note: "" } });
    const HELD = "2099-01-01T00:00:01.000Z", OTHER = "2099-01-01T00:00:02.000Z", CONF = "2099-01-01T00:00:00.500Z";
    const draw = () => w.eval("queue=" + JSON.stringify([loss(HELD, 2), loss(OTHER, 1), loss(CONF, 3)])
      + ";localStorage.setItem('saltQueue',JSON.stringify(queue));qSyncState='server';qReceipts=new Set([" + JSON.stringify(CONF) + "]);qRecMsg='';applyOverlay();renderQueue();");
    posts.length = 0;
    w.eval("switchTab('today')"); await settle();   /* the recovery panel is #queueBox on To do */
    draw();
    const rec = D.querySelector("#qRecovery");
    const discard = D.querySelector("#qRecovery button[onclick=\"qRecDiscard('" + HELD + "')\"]");
    ok(!!rec && !!discard && !rec.querySelector("button[onclick^=\"qRecSend\"]") && ![...rec.querySelectorAll("button")].some((b) => /Send/.test(b.textContent))
      && !!rec.querySelector(".amb-notice__acts > a[href=\"admin?to=needs\"]"),
      "the recovery panel offers each unsent entry Discard alone, and links to Salt Admin");
    ctl.where = "recovery";
    let asked = 0;
    w.localStorage.removeItem("saltWriteKey");
    w.confirm = () => true; w.prompt = () => { asked++; return "retry-key-invented-32-characters-long"; };
    posts.length = 0;
    if (discard) discard.click();
    for (let i = 0; i < 20; i++) await settle();
    const left = JSON.parse(w.eval("JSON.stringify(queue.map(function(q){return q.at;}))"));
    const kept = JSON.parse(w.eval("JSON.stringify(JSON.parse(localStorage.getItem('saltQueue')||'[]').map(function(q){return q.at;}))"));
    ok(!!discard && posts.length === 0 && asked === 0 && JSON.stringify(left) === JSON.stringify([OTHER, CONF]) && JSON.stringify(kept) === JSON.stringify([OTHER, CONF]),
      "a Discard drops the entry it names from this device alone: nothing is posted, no write key is asked for, and the other entries stay: "
      + JSON.stringify({ posts: posts.map((x) => [x.path, x.method]), asked, left, kept }));
    ok(w.eval("OVERLAY_UNSENT") === false,
      "unsent entries are switched out of every figure");
  } finally {
    f.done();
  }
}
