import { webcrypto } from "node:crypto";
import { openMaster } from "../tools/payload.mjs";
import { vaultEncrypt } from "../tools/seed-vault.mjs";

/* B3 of #62: entries left in a Desk device's queue are listed, sent by their own road or discarded, and the overlay can be switched. */
export async function run({ ok, KV, worker }) {
  const pass = "invented-recovery-pass", key = "invented-recovery-key-32-characters";
  const { w } = await openMaster();
  const BOOK = "2099-01-01T00:00:01.000Z", VAULT = "2099-01-01T00:00:02.000Z", NOTE = "2099-01-01T00:00:03.000Z";
  const loss = (at, kg) => ({ at, type: "LOSS", party: null, qty: kg, total: null, status: "unpaid", raw: "Self-use " + kg + " units",
    payload: { mode: "loss", date: "2026-10-01", product: "salt", kg, why: "other", note: "" } });
  const addId = (at, note) => ({ at, type: "ADDID", party: "CX9-TST", qty: null, total: null, status: "addid", raw: "Add CX9-TST to the roster as: customer",
    payload: { mode: "addid", code: "CX9-TST", kind: "customer", parent: null, rev: null, note: note || null, geo: null, tiers: null } });
  try {
    Object.defineProperty(w, "crypto", { value: webcrypto, configurable: true });
    w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
    w.prompt = () => pass; let confirmed = true; w.confirm = () => confirmed;
    w.localStorage.setItem("saltWriteKey", key);
    const box = w.document.createElement("div"); box.id = "queueBox"; w.document.body.appendChild(box);   // To do's queue box (#queueBox), on its own
    const names = await vaultEncrypt(pass, { "CX1-ZED": "Invented name" });
    const queuePosts = [], vaultPosts = []; let queueMode = "ok", vaultMode = "ok";
    const answer = (body, status = 200) => ({ ok: status < 300, status, json: async () => body });
    w.fetch = async (path, options = {}) => {
      path = String(path);
      if (path === "queue" && options.method === "POST") {
        const sent = JSON.parse(options.body); queuePosts.push(sent.queue.map((e) => e.at));
        if (queueMode === "fail") return answer({ ok: false }, 500);
        if (queueMode === "short") return answer({ ok: true, entries: sent.queue.length + 1, droppedAts: [] });
        return answer({ ok: true, entries: sent.queue.length, droppedAts: [] });
      }
      if (path === "vault") return answer({ ok: true, revision: 1 });
      if (path === "vault/pair") return answer({ ok: true, revision: 1, names, places: null });
      if (path.startsWith("vault/inputs/")) {
        vaultPosts.push({ path, body: JSON.parse(options.body) });
        return vaultMode === "fail" ? answer({ ok: false, error: "the pair refused" }, 500) : answer({ ok: true, revision: 2 });
      }
      return answer({ ok: false }, 404);
    };
    const setup = (entries) => {
      w.localStorage.removeItem("saltQueueReceipts");
      w.eval("qReceipts=new Set();qRecMsg='';OVERLAY_UNSENT=true;qSyncState='server';vaultPairVersion=1;render=function(){};renderReveal=function(){};"
        + "qSentThrough=qSentAtLoad='2000-01-01T00:00:00.000Z';queue=" + JSON.stringify(entries) + ";applyOverlay();"
        + "localStorage.setItem('saltQueue',JSON.stringify(queue));renderQueue();");
    };
    const stored = () => JSON.parse(w.localStorage.getItem("saltQueue") || "[]").map((e) => e.at);
    const panel = () => w.document.getElementById("queueBox").innerHTML;
    const q = (at) => JSON.stringify(at);
    /* each send starts on the server road, as a desk the Worker answered (a failed post holds the entry and stays there, 08 Dec 2026) */
    const send = (at) => w.eval("qSyncState='server';qRecSend(" + q(at) + ")");

    /* ---- the panel lists each unsent entry with its road ---- */
    setup([loss(BOOK, 2), addId(VAULT), addId(NOTE, "a note")]);
    const html = panel();
    ok(/Unsent on this device \(3\)/.test(html) && html.includes("qRecSend('" + BOOK + "')") && html.includes("qRecDiscard('" + BOOK + "')"),
      "the recovery panel lists every unsent entry, each with Send and Discard");
    ok(!html.includes("qRecSend('" + NOTE + "')") && html.includes("qRecDiscard('" + NOTE + "')") && /Cannot be sent/.test(html),
      "an entry that cannot go by either road says so and offers only Discard");
    ok(w.eval("qRoad(queue[0])") === "book" && w.eval("qRoad(queue[1])") === "vault" && w.eval("qRoad(queue[2])") === "none",
      "a trade-kind entry takes the book road, a non-bucket Add ID the vault pair");

    /* ---- the book road: kept until the Worker's receipt, listed no more after ---- */
    queueMode = "fail";
    await send(BOOK);
    ok(stored().includes(BOOK) && w.eval("qIsUnsent(queue[0])") === true && panel().includes("qRecSend('" + BOOK + "')"),
      "a refused post leaves the entry in localStorage and in the panel");
    queueMode = "short";
    await send(BOOK);
    ok(w.eval("qIsUnsent(queue[0])") === true && w.eval("qReceipts.has(" + q(BOOK) + ")") === false,
      "an answer whose count is not what was posted is no receipt");
    queueMode = "ok";
    await send(BOOK);
    ok(w.eval("qReceipts.has(" + q(BOOK) + ")") === true && w.eval("qIsUnsent(queue[0])") === false
      && !panel().includes("qRecSend('" + BOOK + "')") && stored().includes(BOOK),
      "the Worker's receipt takes the entry off the unsent list and the book entry's bytes stay for the fold to clear");
    ok(queuePosts.length >= 3 && queuePosts.every((p) => !p.includes(VAULT) && !p.includes(NOTE)),
      "no /queue post ever carried a vault-kind entry, which the Worker refuses whole in pair mode");

    /* ---- the vault road ---- */
    vaultMode = "fail";
    await send(VAULT);
    ok(stored().includes(VAULT) && w.eval("queue.some(q=>q.at===" + q(VAULT) + ")"),
      "a refused vault input leaves the entry where it was");
    vaultMode = "ok";
    const beforePosts = queuePosts.length;
    await send(VAULT);
    const sent = vaultPosts.at(-1);
    ok(sent && sent.path === "vault/inputs/add-id" && sent.body.at === VAULT && sent.body.code === "CX9-TST" && queuePosts.length === beforePosts,
      "a vault-kind entry goes by the pair under its own stamp and never through /queue");
    ok(!stored().includes(VAULT) && w.eval("qReceipts.has(" + q(VAULT) + ")") === true,
      "and leaves the device only once the pair has answered");

    /* ---- discard asks first (17 Dec 2026, the move to Ambient, the Desk, K9: in a sheet, so each Discard is awaited) ---- */
    confirmed = false;
    await w.eval("qRecDiscard(" + q(NOTE) + ")");
    ok(stored().includes(NOTE), "Discard declined at the confirm keeps the entry");
    confirmed = true;
    await w.eval("qRecDiscard(" + q(NOTE) + ")");
    ok(!stored().includes(NOTE), "Discard confirmed removes it");
    /* 17 Dec 2026, the move to Ambient, the Desk (review L2): the Worker confirms the entry while the sheet is open; the yes then discards nothing */
    setup([loss(BOOK, 1)]);
    w.confirm = () => { w.eval("qReceipts.add(" + q(BOOK) + ")"); return true; };
    const keptLate = await w.eval("qRecDiscard(" + q(BOOK) + ")");
    w.confirm = () => confirmed;
    ok(keptLate === false && stored().includes(BOOK) && /Kept/.test(w.eval("qRecMsg")), "an entry the Worker confirmed while Discard asked is kept: " + JSON.stringify({ keptLate, stored: stored() }));

    /* ---- 08 Dec 2026: a Discard on a desk the Worker has not answered (no signal) marks nothing sent, and the entry it leaves
       held survives a reload. The retired download road marked the held queue sent, so a load past the fold's mark dropped an
       entry the cloud never had. Both entries sit at or under the mark, as after a fold elsewhere. ---- */
    for (let i = 0; i < 30; i++) await Promise.resolve();   /* the Discard above posted on the server road: its answer lands first */
    const MARK = w.eval("QUEUE_COMMITTED"), EARLY = "2000-01-01T00:00:00.000Z";
    const HELD = new Date(Date.parse(MARK) - 60000).toISOString(), GONE = new Date(Date.parse(MARK) - 120000).toISOString();
    setup([loss(GONE, 1), loss(HELD, 2)]);
    w.eval("qSyncState='held';qSentMark(" + q(EARLY) + ");");
    confirmed = true;
    await w.eval("qRecDiscard(" + q(GONE) + ")");
    await w.eval("Promise.resolve()");
    const keys = ["saltQueue", "saltQueueSent", "saltQueueReceipts", "saltRefusedAts"].map((k) => [k, w.localStorage.getItem(k)]);
    const { w: again } = await openMaster(undefined, { before(_w, store) { for (const [k, v] of keys) if (v != null) store.set(k, v); } });
    let reloaded = null;
    try { reloaded = again.eval("(function(){var e=queue.find(function(x){return x.at===" + q(HELD) + ";});return !!e&&qIsUnsent(e);})()"); }
    finally { again.close(); }
    ok(!!MARK && w.eval("qSentThrough") === EARLY && w.localStorage.getItem("saltQueueSent") === EARLY && stored().join() === HELD && reloaded === true,
      "a Discard with no signal marks nothing sent, and the entry it leaves held is still held, and unsent, after a reload: "
      + JSON.stringify({ mark: MARK, sent: w.eval("qSentThrough"), stored: stored(), reloaded }));

    /* ---- 08 Dec 2026 (the review): the LAST held entry discarded with no signal, the desk reloaded, then the Worker answering. The
       emptied queue reaches the Worker, so an entry it held for this device without a receipt is not drafted. Driven on the real
       Worker and drafter over an in-memory D1 and KV (maker-queue-withdrawal's world); the master posts with no device id (the build
       adds it, P7), so its key is q:anon. Red by its own mutations: qInit's condition, and the owed mark not kept (this module's
       manifest). ---- */
    {
      const { world } = await import("./maker-queue-withdrawal.mjs");
      const { DatabaseSync } = await import("node:sqlite");
      const { runDrafter } = await import("../src/drafter.js");
      const Wd = world(DatabaseSync, worker);
      const LAST = "2099-01-01T00:00:11.000Z", last = loss(LAST, 1);
      await Wd.kv.put("q:anon", JSON.stringify({ device: "anon", queue: [last] }));
      const { w: a } = await openMaster();
      let b = null, posted = "not asked", owed = null;
      try {
        a.confirm = () => true;
        a.eval("render=function(){};renderReveal=function(){};qSyncState='held';queue=" + JSON.stringify([last]) + ";localStorage.setItem('saltQueue',JSON.stringify(queue));applyOverlay();");
        await a.eval("qRecDiscard(" + q(LAST) + ")"); /* K9: the confirm is a sheet now, answered a microtask later */
        const kept = ["saltQueue", "saltQueueSent", "saltQueueReceipts", "saltRefusedAts", "saltQueueDirty"].map((k) => [k, a.localStorage.getItem(k)]);
        b = (await openMaster(undefined, { before(_w, store) { for (const [k, v] of kept) if (v != null) store.set(k, v); } })).w;
        b.fetch = async (path, init = {}) => { const { cache, ...o } = init || {};
          return worker.fetch(new Request("https://desk.test/" + String(path).replace(/^\//, ""), o), Wd.deskEnv, { waitUntil() {} }); };
        b.eval("render=function(){};renderReveal=function(){};window.__post=null;qPost=(function(f){return function(){window.__post=f.apply(this,arguments);return window.__post;};})(qPost);");
        await b.eval("qInit()");
        posted = await b.eval("window.__post");
        owed = b.localStorage.getItem("saltQueueDirty");
      } finally { a.close(); if (b) b.close(); }
      await runDrafter({ SALT_LEDGER: Wd.d1, SALT_QUEUE: Wd.kv });
      const held = JSON.parse((await Wd.kv.get("q:anon")) || "{\"queue\":[]}").queue.map((e) => e && e.at);
      const drafted = !!Wd.db.prepare("SELECT id FROM draft WHERE id=?").get(LAST) || !!Wd.db.prepare("SELECT id FROM refused WHERE id=?").get(LAST);
      ok(posted === true && !held.includes(LAST) && !drafted && owed === null,
        "the last held entry, discarded with no signal, reaches the Worker as an empty queue once a reloaded desk hears it, and nothing is drafted: "
        + JSON.stringify({ posted, held, drafted, owed }));
    }

    /* ---- the 6d review (08 Dec 2026): a device with no write key holding an owed empty queue, against an armed Worker. The open,
       two ticks (the tick's own call, qPost(true); the build section proves the tick makes it) and a reload's open post quietly:
       nobody is asked for the key and the owed mark stays. A tap that posts (Send) asks once. ---- */
    {
      const { world } = await import("./maker-queue-withdrawal.mjs");
      const { DatabaseSync } = await import("node:sqlite");
      const Wk = world(DatabaseSync, worker);
      const armed = { ...Wk.deskEnv, SALT_WRITE_KEY: "an-invented-write-key-thirty-two-c" };
      let asked = 0, beforeTap = null, owed = null;
      const open = async (seed) => {
        const { w: x } = await openMaster(undefined, { before(_w, store) { for (const [k, v] of seed) if (v != null) store.set(k, v); } });
        x.prompt = () => { asked++; return ""; };
        x.fetch = async (path, init = {}) => { const { cache, ...o } = init || {};
          return worker.fetch(new Request("https://desk.test/" + String(path).replace(/^\//, ""), o), armed, { waitUntil() {} }); };
        x.eval("render=function(){};renderReveal=function(){};window.__post=null;qPost=(function(f){return function(){window.__post=f.apply(this,arguments);return window.__post;};})(qPost);");
        await x.eval("qInit()"); await x.eval("window.__post");
        return x;
      };
      const one = await open([["saltQueue", "[]"], ["saltQueueDirty", "1"]]);
      let two = null;
      try {
        await one.eval("qPost(true)"); await one.eval("qPost(true)");
        const kept = ["saltQueue", "saltQueueDirty"].map((k) => [k, one.localStorage.getItem(k)]);
        two = await open(kept);
        owed = two.localStorage.getItem("saltQueueDirty");
        beforeTap = asked;
        const TAP = "2099-01-01T00:00:12.000Z";
        two.eval("queue=" + JSON.stringify([loss(TAP, 1)]) + ";qReceipts=new Set();");
        await two.eval("qRecSend(" + q(TAP) + ")");
      } finally { one.close(); if (two) two.close(); }
      ok(beforeTap === 0 && owed === "1" && asked === 1,
        "with no write key, an owed empty queue asks for the key at no open, no tick and no reload, the mark kept, and a tap that posts asks once: "
        + JSON.stringify({ beforeTap, owed, afterTap: asked }));
    }

    /* ---- the 6d review, round 2: the other two posts the desk makes by itself are quiet too, each driven with qSyncState
       'server', a Worker answering 401 and no stored key. The Book's trim (bookTrimQueue), when a Book has taken an entry this
       device holds; and the boot's post after load, when the load itself cleared a folded entry (queueCleared). ---- */
    {
      const MK = w.eval("QUEUE_COMMITTED"), TAKEN = new Date(Date.parse(MK) - 60000).toISOString();
      const unauth = async (path, init = {}) => ({ ok: false, status: 401, json: async () => ({ ok: false, error: "the write key is missing" }) });
      /* the Book's trim, on a desk already open */
      const { w: t } = await openMaster();
      let trimAsked = 0, trimPosted = null;
      try {
        t.prompt = () => { trimAsked++; return ""; };
        t.fetch = unauth;
        t.eval("render=function(){};renderReveal=function(){};renderQueue=function(){};window.__post=null;qPost=(function(f){return function(){window.__post=f.apply(this,arguments);return window.__post;};})(qPost);"
          + "qSyncState='server';qSentMark(" + q(MK) + ");BOOK_MARK=" + q(MK) + ";queue=" + JSON.stringify([loss(TAKEN, 1)]) + ";bookTrimQueue();");
        trimPosted = await t.eval("window.__post");
      } finally { t.close(); }
      ok(trimPosted === false && trimAsked === 0,
        "the Book's trim posts the shortened queue quietly: a 401 asks for no key: " + JSON.stringify({ trimPosted, trimAsked }));

      /* the boot's post: the page loads holding an entry the fold has taken, the ping answers, the queue POST is refused 401. The
         window's fetch is held as a property no later write replaces, so the page's own boot reads through it. */
      let bootAsked = 0; const bootPosts = [];
      const answer = async (path, init = {}) => { const p = String(path);
        if (p.startsWith("queue/ping")) return { ok: true, status: 200, json: async () => ({ ok: true, cloud: true }) };
        if (p === "queue" && init.method === "POST") { bootPosts.push(p); return unauth(); }
        return { ok: false, status: 404, json: async () => ({ ok: false }) }; };
      const { w: boot } = await openMaster(undefined, { before(bw, store) {
        store.set("saltQueue", JSON.stringify([loss(TAKEN, 1)])); store.set("saltQueueSent", MK);
        bw.prompt = () => { bootAsked++; return ""; };
        Object.defineProperty(bw, "fetch", { configurable: true, get: () => answer, set() { } });
      } });
      let cleared = null;
      try {
        const t0 = Date.now();
        while (Date.now() - t0 < 5000 && !(bootPosts.length && boot.eval("qSyncState") === "server")) await new Promise((r) => setImmediate(r));
        for (let i = 0; i < 30; i++) await Promise.resolve();
        cleared = boot.eval("queueCleared");
      } finally { boot.close(); }
      ok(cleared === 1 && bootPosts.length === 1 && bootAsked === 0,
        "the boot's post after a load that cleared a folded entry is quiet: a 401 asks for no key: " + JSON.stringify({ cleared, posts: bootPosts.length, bootAsked }));
    }

    /* ---- the overlay switch and the marks ---- */
    const U = "2099-01-01T00:00:09.000Z", R = "2099-01-01T00:00:08.000Z";
    setup([loss(U, 3), loss(R, 4)]);
    w.eval("qReceipts.add(" + q(R) + ")");
    const base = w.eval("BASE_SELFUSE.length");
    w.eval("applyOverlay();renderProvBar();");
    ok(w.eval("selfUseLog.length") === base + 2 && w.eval("provUnsent") === 1 && w.eval("unsentAts.has(" + q(U) + ")") === true,
      "switch on: an unsent entry folds into the figures and is counted as unsent, a receipted one is not");
    ok(/<b>1<\/b> is <b>unsent<\/b>/.test(w.document.getElementById("provBar").innerHTML),
      "and the bar over every figure says how many are unsent");
    w.eval("OVERLAY_UNSENT=false;applyOverlay();renderProvBar();");
    ok(w.eval("selfUseLog.length") === base + 1 && w.eval("provUnsent") === 0 && w.eval("provCount") === 1,
      "switch off: the unsent entry leaves every figure and the receipted one stays");
    /* 1 Nov 2026: the panel's grey line is one sentence (it read: None counts in any figure.) */
    ok(/counted in no figure/.test(w.eval("renderRecovery()")), "and the panel says so");

    /* ---- the Worker: in pair mode a post omitting a vault-kind entry the device still holds does not withdraw it ---- */
    const kv = new KV(), env = { SALT_QUEUE: kv, VAULT_STORE: "pair", REQUIRE_ACCESS: "0" };
    const held = addId(VAULT), keep = loss(BOOK, 2);
    const reset = () => kv.put("q:dev1", JSON.stringify({ device: "dev1", queue: [keep, held] }));
    const post = async (vaultHeld) => (await worker.fetch(new Request("https://desk.test/queue", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ device: "dev1", queue: [keep], vaultHeld }) }), env, { waitUntil() {} })).json();
    const inKv = async () => JSON.parse(await kv.get("q:dev1")).queue.map((e) => e.at);
    await reset();
    const r = await post([VAULT]);
    ok(r.ok && (await inKv()).includes(VAULT) && r.entries === 1 && r.carried === 1,
      "a post that omits a vault-kind entry the device still holds leaves it in KV, carried and not counted as posted");
    await post([]);
    ok(!(await inKv()).includes(VAULT) && (await inKv()).includes(BOOK), "a discarded vault entry (no longer held) leaves KV on the next post");
    const rejDb = { prepare: (sql) => { const st = { bind: () => st, first: async () => /FROM draft/.test(sql) ? { status: "rejected" } : null,
      all: async () => ({ results: [] }), run: async () => ({ meta: { changes: 1 }, success: true }) }; return st; } };
    await reset();
    const rr = await (await worker.fetch(new Request("https://desk.test/queue", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ device: "dev1", queue: [keep], vaultHeld: [VAULT] }) }), { ...env, SALT_LEDGER: rejDb }, { waitUntil() {} })).json();
    ok(rr.carried === undefined || rr.carried === 0 ? !(await inKv()).includes(VAULT) : false, "a vault entry whose draft was rejected is not carried back");
  } finally { w.close(); }
}
