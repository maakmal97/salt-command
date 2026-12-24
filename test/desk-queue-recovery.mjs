import { webcrypto } from "node:crypto";
import { openMaster } from "../tools/payload.mjs";

/* Entries left in a Desk device's queue are listed and discarded, and the overlay can be switched. The Desk
   is read only and sends nothing: the panel is Discard alone, naming Salt Admin, with no post, so no road on the Desk (a Discard, the open, a Book trim, the
   boot after a load that cleared an entry) makes any request but a read. */
export async function run({ ok, KV, worker }) {
  const key = "invented-recovery-key-32-characters";
  const { w } = await openMaster();
  const BOOK = "2099-01-01T00:00:01.000Z", VAULT = "2099-01-01T00:00:02.000Z", NOTE = "2099-01-01T00:00:03.000Z";
  const loss = (at, kg) => ({ at, type: "LOSS", party: null, qty: kg, total: null, status: "unpaid", raw: "Self-use " + kg + " units",
    payload: { mode: "loss", date: "2026-10-01", product: "salt", kg, why: "other", note: "" } });
  const addId = (at, note) => ({ at, type: "ADDID", party: "CX9-TST", qty: null, total: null, status: "addid", raw: "Add CX9-TST to the roster as: customer",
    payload: { mode: "addid", code: "CX9-TST", kind: "customer", parent: null, rev: null, note: note || null, geo: null, tiers: null } });
  /* every request a page makes that is not a read: the Desk must make none */
  const writesOf = (log) => log.filter((x) => (x.method || "GET").toUpperCase() !== "GET");
  try {
    Object.defineProperty(w, "crypto", { value: webcrypto, configurable: true });
    w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
    let confirmed = true; w.confirm = () => confirmed;
    let asked = 0; w.prompt = () => { asked++; return ""; };
    w.localStorage.setItem("saltWriteKey", key);
    const box = w.document.createElement("div"); box.id = "queueBox"; w.document.body.appendChild(box);   // To do's queue box (#queueBox), on its own
    const calls = [];
    const answer = (body, status = 200) => ({ ok: status < 300, status, json: async () => body });
    w.fetch = async (path, options = {}) => {
      path = String(path); calls.push({ path, method: options.method || "GET" });
      if (path.startsWith("queue/ping")) return answer({ ok: true, cloud: true });
      if (path === "vault") return answer({ ok: true, revision: 1 });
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
    const R0 = "2099-01-01T00:00:01.500Z", B2 = "2099-01-01T00:00:05.000Z";
    const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

    /* ---- the panel lists each unsent entry with Discard alone, and names Salt Admin ---- */
    setup([loss(BOOK, 2), addId(VAULT), addId(NOTE, "a note")]);
    const html = panel();
    ok(/Unsent on this device \(3\)/.test(html) && [BOOK, VAULT, NOTE].every((a) => html.includes("qRecDiscard('" + a + "')")),
      "the recovery panel lists every unsent entry, each with Discard");
    const gone = ["qRecSend", "qRoad", "qVaultInput", "qPost", "qFlush", "qCloudQueue", "qPayload", "qDirtyMark", "qSentMark", "qReceipt", "qDropRejected"];
    ok(!/qRecSend|>Send</.test(html) && gone.every((f) => w.eval("typeof " + f) === "undefined"),
      "and nothing on the Desk sends: Send, the two roads and the post itself are gone (item 4 steps D and E1): " + JSON.stringify(gone.filter((f) => w.eval("typeof " + f) !== "undefined")));
    const toAdmin = w.document.querySelector("#qRecovery .amb-notice__acts > a[href=\"admin?to=needs\"]");
    ok(!!toAdmin && /Open Salt Admin/.test(toAdmin.textContent) && /check Salt Admin, record it again if missing, then discard it[.]/.test(w.document.querySelector("#qRecovery .amb-notice").textContent),
      "the notice says to check Salt Admin, record the entry again if it is missing there, then discard it, and links to Salt Admin");

    /* ---- a Discard drops the entry on this device alone: no request leaves the page, and the other unsent entry stays held ---- */
    setup([loss(BOOK, 2), loss(B2, 1), loss(R0, 1)]);
    w.eval("qReceipts.add(" + q(R0) + ");");
    calls.length = 0; confirmed = true;
    const dropped = await w.eval("qRecDiscard(" + q(BOOK) + ")");
    await settle();
    ok(dropped === true && writesOf(calls).length === 0 && !stored().includes(BOOK) && stored().includes(B2) && stored().includes(R0) && asked === 0,
      "a Discard drops the entry from this device and sends nothing, asks for no key, and the other entries stay held: " + JSON.stringify({ calls, stored: stored(), asked }));
    /* the open sends nothing either, though the queue holds a confirmed entry and an unsent one */
    calls.length = 0;
    await w.eval("qInit()");
    await settle();
    ok(writesOf(calls).length === 0 && calls.some((x) => x.path.startsWith("queue/ping")) && w.eval("qSyncState") === "server",
      "the open asks the Worker's ping and reads, and posts nothing: " + JSON.stringify(calls));

    /* ---- discard asks first (the Desk, K9: in a sheet, so each Discard is awaited) ---- */
    setup([loss(BOOK, 2), addId(VAULT), addId(NOTE, "a note")]);
    confirmed = false;
    await w.eval("qRecDiscard(" + q(NOTE) + ")");
    ok(stored().includes(NOTE), "Discard declined at the confirm keeps the entry");
    confirmed = true;
    await w.eval("qRecDiscard(" + q(NOTE) + ")");
    ok(!stored().includes(NOTE), "Discard confirmed removes it");
    /* the entry leaves the queue while the sheet is open (a Book trim took it); the yes then drops nothing else */
    setup([loss(BOOK, 1), loss(B2, 1)]);
    w.confirm = () => { w.eval("queue=queue.filter(function(x){return x.at!==" + q(BOOK) + ";});"); return true; };
    const late = await w.eval("qRecDiscard(" + q(BOOK) + ")");
    w.confirm = () => confirmed;
    ok(late === false && w.eval("queue.length") === 1 && w.eval("queue[0].at") === B2, "an entry gone while Discard asked is not discarded again, and nothing else goes: " + JSON.stringify({ late }));

    /* ---- a Discard on a desk the Worker has not answered (no signal) marks nothing sent, and the entry it leaves
       held survives a reload. Both entries sit at or under the mark, as after a fold elsewhere. ---- */
    const MARK = w.eval("QUEUE_COMMITTED"), EARLY = "2000-01-01T00:00:00.000Z";
    const HELD = new Date(Date.parse(MARK) - 60000).toISOString(), GONE = new Date(Date.parse(MARK) - 120000).toISOString();
    setup([loss(GONE, 1), loss(HELD, 2)]);
    w.eval("qSyncState='held';qSentThrough=" + q(EARLY) + ";localStorage.setItem('saltQueueSent'," + q(EARLY) + ");");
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

    /* ---- the two roads the desk took by itself post nothing: the Book's trim, when a Book has taken an entry this device holds, and the
       boot after a load that cleared a folded entry (queueCleared). Each was a quiet post before item 4 step E1. ---- */
    {
      const MK = w.eval("QUEUE_COMMITTED"), TAKEN = new Date(Date.parse(MK) - 60000).toISOString();
      const { w: t } = await openMaster();
      const trimCalls = []; let trimmed = null;
      try {
        t.fetch = async (path, init = {}) => { trimCalls.push({ path: String(path), method: init.method || "GET" }); return { ok: false, status: 404, json: async () => ({ ok: false }) }; };
        t.eval("render=function(){};renderReveal=function(){};renderQueue=function(){};"
          + "qSyncState='server';qSentThrough=" + q(MK) + ";BOOK_MARK=" + q(MK) + ";queue=" + JSON.stringify([loss(TAKEN, 1)]) + ";bookTrimQueue();");
        for (let i = 0; i < 30; i++) await Promise.resolve();
        trimmed = t.eval("queue.length");
      } finally { t.close(); }
      ok(trimmed === 0 && writesOf(trimCalls).length === 0,
        "the Book's trim drops the entry the Book holds and posts nothing: " + JSON.stringify({ trimmed, trimCalls }));

      const bootCalls = [];
      const reply = async (path, init = {}) => { const p = String(path); bootCalls.push({ path: p, method: init.method || "GET" });
        if (p.startsWith("queue/ping")) return { ok: true, status: 200, json: async () => ({ ok: true, cloud: true }) };
        return { ok: false, status: 404, json: async () => ({ ok: false }) }; };
      const { w: boot } = await openMaster(undefined, { before(bw, store) {
        store.set("saltQueue", JSON.stringify([loss(TAKEN, 1)])); store.set("saltQueueSent", MK);
        Object.defineProperty(bw, "fetch", { configurable: true, get: () => reply, set() { } });
      } });
      let cleared = null;
      try {
        const t0 = Date.now();
        while (Date.now() - t0 < 5000 && boot.eval("qSyncState") !== "server") await new Promise((r) => setImmediate(r));
        for (let i = 0; i < 30; i++) await Promise.resolve();
        cleared = boot.eval("queueCleared");
      } finally { boot.close(); }
      ok(cleared === 1 && bootCalls.some((x) => x.path.startsWith("queue/ping")) && writesOf(bootCalls).length === 0,
        "the boot after a load that cleared a folded entry asks the ping and posts nothing: " + JSON.stringify({ cleared, writes: writesOf(bootCalls) }));
    }

    /* ---- on the real Worker and drafter over an in-memory D1 and KV: a device holding a confirmed entry and one the Worker never confirmed
       opens with signal and discards the unsent one. Nothing it does reaches the Worker but reads: KV keeps exactly what it held, and the
       unsent entry is neither queued nor drafted. ---- */
    {
      const { world } = await import("./maker-queue-withdrawal.mjs");
      const { DatabaseSync } = await import("node:sqlite");
      const { runDrafter } = await import("../src/drafter.js");
      const We = world(DatabaseSync, worker);
      const OLD = "2099-01-01T00:00:12.500Z", NEW = "2099-01-01T00:00:13.000Z";
      await We.kv.put("q:anon", JSON.stringify({ device: "anon", queue: [loss(OLD, 1)] }));
      const before = await We.kv.get("q:anon");
      const seed = [["saltQueue", JSON.stringify([loss(OLD, 1), loss(NEW, 2)])], ["saltQueueSent", "2000-01-01T00:00:00.000Z"], ["saltQueueReceipts", JSON.stringify([OLD])]];
      const { w: e } = await openMaster(undefined, { before(_w, store) { for (const [k, v] of seed) store.set(k, v); } });
      const sent = []; let held = [];
      try {
        e.confirm = () => true;
        e.fetch = async (path, init = {}) => { const { cache, ...o } = init || {}; sent.push({ path: String(path), method: o.method || "GET" });
          return worker.fetch(new Request("https://desk.test/" + String(path).replace(/^\//, ""), o), We.deskEnv, { waitUntil() {} }); };
        e.eval("render=function(){};renderReveal=function(){};");
        await e.eval("qInit()");
        await e.eval("qRecDiscard(" + q(NEW) + ")");
        for (let i = 0; i < 30; i++) await Promise.resolve();
        held = JSON.parse(e.localStorage.getItem("saltQueue") || "[]").map((x) => x && x.at);
      } finally { e.close(); }
      await runDrafter({ SALT_LEDGER: We.d1, SALT_QUEUE: We.kv });
      const after = await We.kv.get("q:anon");
      const drafted = !!We.db.prepare("SELECT id FROM draft WHERE id=?").get(NEW) || !!We.db.prepare("SELECT id FROM refused WHERE id=?").get(NEW);
      ok(writesOf(sent).length === 0 && after === before && !drafted && held.join() === OLD,
        "a device that opens and discards an unsent entry sends the Worker nothing: KV holds what it held, the entry is not drafted, and only the confirmed one stays on the device: "
        + JSON.stringify({ writes: writesOf(sent), same: after === before, drafted, held }));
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
    /* the panel's grey line is one sentence (it read: None counts in any figure.) */
    ok(/counted in no figure/.test(w.eval("renderRecovery()")), "and the panel says so");

    /* ---- the Worker: a device queue posted before step E1 is left as it stands. In pair mode a post that omitted a vault-kind entry the
       device still held carried it in KV until step E2, which retired the post: it is refused, and the held queue is unmoved ---- */
    const kv = new KV(), env = { SALT_QUEUE: kv, VAULT_STORE: "pair", REQUIRE_ACCESS: "0" };
    const held = addId(VAULT), keep = loss(BOOK, 2);
    await kv.put("q:dev1", JSON.stringify({ device: "dev1", queue: [keep, held] }));
    const before = await kv.get("q:dev1");
    const res = await worker.fetch(new Request("https://desk.test/queue", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ device: "dev1", queue: [], vaultHeld: [] }) }), env, { waitUntil() {} });
    const said = await res.json();
    ok(res.status === 410 && said.code === "desk-read-only" && await kv.get("q:dev1") === before,
      "a post that would empty a held device queue is refused, and the queue, its vault-kind entry included, is left as it stood");
  } finally { w.close(); }
}
