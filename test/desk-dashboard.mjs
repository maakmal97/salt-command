import { openMaster } from "../tools/payload.mjs";

/* B5 of #62: the Desk is a dashboard. Every part is drawn with a fixture of everything that used to carry a control, every
   control on the page is pressed, and nothing may leave the page but the writes the Desk keeps: the restock date, the pin
   filing through the vault, an alert and the waiting stamp. The recovery panel's Send is the
   only road to /queue. */
/* Four sections since 02 Dec 2026 (build speed fix 5a), each on its own window of this one fixture: every control pressed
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
      /* THE CHART WAITERS ARE LET GO (04 Dec 2026). jsdom never fetches assets/chart.umd.js, so ensureChart's queue (chartWait)
         never flushes and every render adds its draws to it, each holding its canvas and, through the canvas, the whole part it
         was drawn in. On the map and ledger parts that was 61 MB a render, 1.25 GB over the second half of the views, which a
         shard's late heap took over its 2 GB cap (2 of 7 runs on 04 Dec 2026). No Chart is set in this file, so no waiter
         would ever run: emptying the queue changes nothing a check reads. */
      w.eval("if(chartWait)chartWait.length=0");
    };
    /* one entry this device holds and the Worker has not confirmed: the recovery panel offers it Send and Discard */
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
    const forbidden = /^(drafts\/|orders\/[^/]+\/(accept|handed|cash|received|notfound|again|offer|withdraw|restate|amend)|orders\/(?!waiting$)[^/]+$|claims\/[^/]+\/(received|notfound)|threads|bulletin|hush|bio|queue|inputs|draft-now)/;
    const allowed = /^(expected|orders\/waiting|geo\/expand|push\/(subscribe|unsubscribe|send)|vault(\/.*)?)$/;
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
    posts.length = 0;
    w.eval("switchTab('inventory')"); await settle();   /* the restock date is on Stock since 17 Oct 2026 */
    w.eval("EXPECTED={salt:'2099-01-01'};expDraw()");   /* 15 Nov 2026: a held day keeps the control on whatever the light */
    const inp = D.getElementById("exp_salt");
    if (inp) inp.value = "2099-12-31";
    ctl.where = "expected";
    const set = D.querySelector('button[data-expset="salt"]');
    if (set) set.click();
    await settle();
    ok(!!set && posts.some((p) => p.path === "expected" && JSON.parse(p.body).product === "salt" && JSON.parse(p.body).on === "2099-12-31"),
      "the restock date's Set still posts the day to /expected: " + JSON.stringify(posts.map((p) => p.path)));
    posts.length = 0;
    w.eval("ORD_TOLD=null;ORD_READ=true;AP_READ=true;ORD_AT=Date.now();AP_AT=Date.now();ordUnread='';apUnread='';ordNeedKey=false;apNeedKey=false;");
    await w.eval("ordTell()");
    ok(posts.some((p) => p.path === "orders/waiting" && JSON.parse(p.body).n >= 0),
      "the waiting stamp still goes to the site on a load: " + JSON.stringify(posts.map((p) => p.path)));
    /* the two reads the Desk keeps (18 Oct 2026: no card draws them) fill what To do, the rail and Spots to file read, and post nothing of their own */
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
    /* ---- the recovery panel is the one road to /queue ---- */
    posts.length = 0;
    w.eval("switchTab('today')"); await settle();   /* the recovery panel is #queueBox on To do since 18 Oct 2026 */
    w.eval("qSyncState='server';qRecBusy=false;qReceipts=new Set();qRecMsg='';renderQueue()");
    const send = D.querySelector("#qRecovery button[onclick^=\"qRecSend\"]");
    ctl.where = "recovery";
    if (send) send.click();
    await settle();
    ok(!!send && posts.some((p) => p.path === "queue" && p.in === "recovery"),
      "the recovery panel's Send still posts the entry it holds to /queue: " + JSON.stringify(posts.map((p) => p.path)));
    /* the road a missing or wrong key takes: the first post is answered 401, the key is asked for, and the same entry goes again with it */
    posts.length = 0; ctl.first401 = true; w.prompt = () => "retry-key-invented-32-characters-long";
    w.localStorage.removeItem("saltWriteKey");
    w.eval("queue=" + JSON.stringify([{ at: "2099-01-01T00:00:02.000Z", type: "LOSS", party: null, qty: 1, total: null, status: "unpaid", raw: "Self-use 1 unit", payload: { mode: "loss", date: "2026-10-01", product: "salt", kg: 1, why: "other", note: "" } }])
      + ";qSyncState='server';qRecBusy=false;qReceipts=new Set();qRecMsg='';applyOverlay();renderQueue();");
    ctl.where = "recovery";
    const send401 = D.querySelector("#qRecovery button[onclick^=\"qRecSend\"]");
    if (send401) send401.click();
    for (let i = 0; i < 100 && posts.filter((p) => p.path === "queue").length < 2; i++) await settle();
    const qp = posts.filter((p) => p.path === "queue");
    ok(!!send401 && qp.length === 2 && !qp[0].headers["X-Salt-Key"] && qp[1].headers["X-Salt-Key"] === "retry-key-invented-32-characters-long"
      /* the same entries, not the same bytes: the payload's `updated` is stamped at each send */
      && JSON.stringify(JSON.parse(qp[0].body).queue) === JSON.stringify(JSON.parse(qp[1].body).queue) && JSON.parse(qp[1].body).queue.length === 1,
      "a 401 on the recovery Send asks for the write key and sends the same entry again with it: " + JSON.stringify(qp.map((p) => [p.headers["X-Salt-Key"] || null, p.body.length])));
    ok(w.eval("OVERLAY_UNSENT") === false,
      "unsent entries are switched out of every figure");
  } finally {
    f.done();
  }
}
