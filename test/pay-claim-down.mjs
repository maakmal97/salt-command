/* A CLAIM NAMES NO ACCOUNT SALT QR HAS SUSPENDED NOW.
 * Before this, the order book checked only the flag baked in at the last paysync, so a customer could claim a payment to an
 * account he had suspended live in Salt QR's /admin. The Worker now reads the same flags the pay sheet draws by (stmt/paystate.js
 * payDownKept: the fresh /state.json, else the baked flags OR the last fresh word kept in KV `paydown`) and refuses, before the
 * move, a rail choice or a claim whose body names a suspended account, on the account road and on an order's method and pay.
 * AND IT TAKES EVERY ACCOUNT THE SHEET OFFERS: one opened since the last paysync was offered by the live flags and refused by the baked one (27 Dec 2026).
 * Each check is proved red by its own mutation (test/pay-claim-down.mutations.json, run with tools/section.mjs). */
import { orderBook } from "./orderbook-harness.mjs";
import { signIns } from "./signins-harness.mjs";

export async function run({ ok, KV }) {
  const PS = await import("../stmt/paystate.js");
  const O = await import("../stmt/orders.js");
  const TF = await import("../stmt/testfix.js");
  const stmtW = (await import("../stmt/worker.js")).default;

  /* ---- 1: the pure check */
  const eff = { maybank: true, wise: false, instapay: true, tngbiz: true };
  ok(PS.railDownKey({ method: "qr", account: "maybank" }, eff) === "maybank" && PS.railDownKey({ method: "transfer", account: "maybank" }, eff) === "maybank",
    "a code or a transfer naming a suspended account is named");
  ok(PS.railDownKey({ method: "jompay", account: "instapay" }, eff) === "instapay", "and so is JomPAY on a suspended biller account");
  ok(PS.railDownKey({ method: "tngbiz" }, eff) === "tngbiz", "the Touch 'n Go Business code is read by its own key, its body naming no account");
  ok(PS.railDownKey({ method: "transfer", account: "wise" }, eff) === null && PS.railDownKey({ method: "cod" }, eff) === null && PS.railDownKey({ amount: 5 }, eff) === null,
    "an account up, cash, or a body naming no method is not refused");
  ok(PS.railDownKey({ method: "qr", account: "maybank" }, null) === null, "with no flags read at all the check stands down, pickRail reading the baked flags");

  /* ---- 2: the Worker's two roads */
  const call = async (env, path, headers, body) => {
    const r = await stmtW.fetch(new Request("https://k7m3p2.example" + path, { method: "POST", headers: Object.assign({ "content-type": "application/json" }, headers), body: JSON.stringify(body) }), env);
    let b = null; try { b = await r.json(); } catch (e) { b = null; }
    return { status: r.status, b: b || {} };
  };
  const stateOf = (m) => new Response(JSON.stringify({ maintenance: m, order: [] }));
  const mkEnv = (state) => {
    const calls = [];
    const bk = orderBook({});
    return { calls, bk, env: { ORDERBOOK: bk.ns, STMT_DESK_KEY: "desk-key", STMT: new KV(), SIGNINS: signIns(), QRCMD: { fetch: async (u) => { calls.push(String(u)); if (state instanceof Error) throw state; return /state\.json$/.test(String(u)) ? stateOf(state) : new Response("", { status: 404 }); } } } };
  };
  const U = "abcd-efgh";
  const claimOf = (method, account, n) => Object.assign({ amount: 12, method, rid: "r" + n }, account ? { account } : {});
  const filed = async (w) => w.bk.db.prepare("SELECT COUNT(*) AS n FROM acl").get().n;

  const D = mkEnv({ maybank: true, instapay: true, tngbiz: true });
  const SD = { "X-Stmt-Session": await O.mintSession(D.env, U) };
  const r1 = await call(D.env, "/account/claim", SD, claimOf("transfer", "maybank", 1));
  ok(r1.status === 409 && r1.b.code === "railDown" && (await filed(D)) === 0, "a claim on the account naming a suspended account is refused railDown and nothing is filed: " + r1.status + " " + r1.b.code);
  const r1j = await call(D.env, "/account/claim", SD, claimOf("jompay", "instapay", 2));
  ok(r1j.status === 409 && r1j.b.code === "railDown", "and so is a JomPAY claim on a suspended biller: " + r1j.status + " " + r1j.b.code);
  const r1t = await call(D.env, "/account/claim", SD, claimOf("tngbiz", null, 3));
  ok(r1t.status === 409 && r1t.b.code === "railDown", "and a Touch 'n Go Business claim while that code is suspended: " + r1t.status + " " + r1t.b.code);

  const UP = mkEnv({ maybank: false });
  const SU = { "X-Stmt-Session": await O.mintSession(UP.env, U) };
  const r2 = await call(UP.env, "/account/claim", SU, claimOf("transfer", "maybank", 4));
  ok(r2.status === 200 && r2.b.ok === true && (await filed(UP)) === 1 && UP.calls.some((u) => /state\.json$/.test(u)),
    "with the account up in Salt QR the same claim is recorded, its state read fresh: " + r2.status + " " + (r2.b.code || ""));

  /* the state unreadable: the last fresh word kept in KV still holds his suspension */
  const K = mkEnv(new Error("state down"));
  await K.env.STMT.put(PS.PAYDOWN_KEY, JSON.stringify({ v: 1, at: Date.now() - 36e5, down: { maybank: true } }));
  const SK = { "X-Stmt-Session": await O.mintSession(K.env, U) };
  const r3 = await call(K.env, "/account/claim", SK, claimOf("qr", "maybank", 5));
  ok(r3.status === 409 && r3.b.code === "railDown", "with Salt QR's state unreadable, the last fresh word still refuses a claim on the account he suspended: " + r3.status + " " + r3.b.code);
  const r3w = await call(K.env, "/account/claim", SK, claimOf("transfer", "wise", 6));
  ok(r3w.status === 200 && r3w.b.ok === true, "while an account the word left up is still taken: " + r3w.status + " " + (r3w.b.code || ""));

  /* an order's moves: the check runs ahead of the move, so an order that does not exist shows where it stands */
  const OID = "20261109120000-abc";
  const p1 = await call(D.env, "/orders/" + OID + "/pay", SD, claimOf("transfer", "maybank", 7));
  ok(p1.status === 409 && p1.b.code === "railDown", "a claim on an order naming a suspended account is refused before the order is read: " + p1.status + " " + p1.b.code);
  const m1 = await call(D.env, "/orders/" + OID + "/method", SD, { method: "qr", account: "maybank" });
  ok(m1.status === 409 && m1.b.code === "railDown", "and so is choosing that account as the order's way to pay: " + m1.status + " " + m1.b.code);
  const p2 = await call(UP.env, "/orders/" + OID + "/pay", SU, claimOf("transfer", "maybank", 8));
  ok(p2.b.code === "noOrder", "with the account up the same claim reaches the order (which does not exist): " + p2.status + " " + (p2.b.code || p2.b.error || ""));
  const p3 = await call(D.env, "/orders/" + OID + "/pay", SD, { amount: 12, rid: "r9" });
  ok(p3.b.code !== "railDown", "a claim naming no way to pay is not refused by the check (the order's own way stands, as before): " + p3.status + " " + (p3.b.code || ""));
  const say = mkEnv({ maybank: true });
  const SS = { "X-Stmt-Session": await O.mintSession(say.env, U) };
  await call(say.env, "/orders/" + OID + "/say", SS, { text: "hello", method: "qr", account: "maybank", rid: "r10" });
  ok(!say.calls.some((u) => /state\.json$/.test(u)), "a move that books no money never reads Salt QR's state");

  /* a practice account answers off its fixture first and never reads Salt QR */
  const T = mkEnv({ maybank: true });
  const ST = { "X-Stmt-Session": await O.mintSession(T.env, TF.TEST_USER) };
  const t1 = await call(T.env, "/account/claim", ST, claimOf("transfer", "maybank", 11));
  ok(t1.b.code !== "railDown" && !T.calls.some((u) => /state\.json$/.test(u)), "a practice account's claim never reads Salt QR: " + t1.status + " " + (t1.b.code || ""));
  await call(T.env, "/orders/" + OID + "/pay", ST, claimOf("transfer", "maybank", 12));
  ok(!T.calls.some((u) => /state\.json$/.test(u)), "nor does a practice account's move on an order its fixture lacks");

  /* ---- 3: AN ACCOUNT HE HAS OPENED SINCE THE LAST PAYSYNC. The sheet offers it by the live flags, so it is taken when it is chosen: hidden in the
     carried copy, open live. The accounts are made up and put on the carried list for these checks alone, the Desk's copy of the order book with it */
  const lists = [(await import("../stmt/pay.js")).PAY_ACCOUNTS, (await import("../src/ob/pay.js")).PAY_ACCOUNTS];
  const made = (key, maintenance) => ({ key, name: "Made Up " + key, qr: true, transfer: true, jompay: true, maintenance });
  const biz = lists.map((l) => l.find((a) => a.key === "tngbiz")), bizWas = biz.map((a) => a && a.maintenance);
  for (const l of lists) l.push(made("opened", true), made("closed", false), made("steady", false));
  const RAILS = ["qr", "transfer", "jompay"];
  let n = 100;
  const at = async (state, word) => {
    const w = mkEnv(state);
    if (word) await w.env.STMT.put(PS.PAYDOWN_KEY, JSON.stringify({ v: 1, at: Date.now() - 36e5, down: word }));
    const s = { "X-Stmt-Session": await O.mintSession(w.env, U) };
    const o = await O.placeOrder(w.env, U, { product: "salt", qty: 2, mode: "collect", place: "", unit: 100, total: 200, week: "", rid: "made-up-order-" + (++n) + "-0000" });
    await w.bk.book.fetch(new Request("https://orderbook/desk", { method: "POST", body: JSON.stringify({ u: U, id: o.order.id, body: { status: "acknowledged", delivery: 0 } }) }));
    const say = (r) => r.status + (r.b.code ? " " + r.b.code : "");
    const three = async (method, account) => [
      say(await call(w.env, "/account/claim", s, claimOf(method, account, ++n))),
      say(await call(w.env, "/orders/" + o.order.id + "/method", s, { method, ...(account ? { account } : {}), rid: "r" + (++n) })),
      say(await call(w.env, "/orders/" + o.order.id + "/pay", s, claimOf(method, account, ++n)))];
    return { w, s, three };
  };
  const all = async (x, account) => { const o = {}; for (const m of RAILS) o[m] = (await x.three(m, account)).join(", "); return o; };
  const every = (o, want) => RAILS.every((m) => o[m] === [want, want, want].join(", "));
  try {
    const live = await at({ opened: false, closed: true });
    const a1 = await all(live, "opened");
    ok(every(a1, "200"), "an account opened since the last paysync is taken by QR, transfer and JomPAY, on the account's claim, an order's way and an order's claim: " + JSON.stringify(a1));
    const a2 = await all(live, "closed");
    ok(every(a2, "409 railDown"), "and one suspended since is refused railDown on every one of them: " + JSON.stringify(a2));

    /* Salt QR's state unreadable: the word filed may add a suspension and never lifts one, so the sheet and the claim agree on all three */
    const kept = await at(new Error("state down"), { opened: false, closed: true, steady: false });
    const b1 = await all(kept, "opened"), b2 = await all(kept, "closed");
    const files = JSON.stringify({ v: 1, at: Date.now(), accounts: ["opened", "closed", "steady"].map((key) => ({ key, acct: "88800000" + "0001" })) });
    const sheet = async (x) => { await x.w.env.STMT.put("paycodes", files);
      const r = await stmtW.fetch(new Request("https://k7m3p2.example/pay/accounts", { headers: x.s }), x.w.env), b = await r.json(); return { keys: Object.keys(b.accounts || {}).join(), down: "down" in b }; };
    const s1 = await sheet(live), s2 = await sheet(kept);
    ok(s1.keys === "opened,steady" && s1.down, "the sheet offers the opened account and not the suspended one, the live state read: " + JSON.stringify(s1));
    ok(s2.keys === "steady" && !s2.down && every(b1, "409 railDown") && every(b2, "409 railDown"),
      "with Salt QR unreadable an account opened since the last paysync is neither offered nor taken, nor is the suspended one: " + JSON.stringify([s2, b1, b2]));
    const b3 = await all(await at(new Error("state down"), { opened: false, closed: true, steady: false }), "steady");
    ok(every(b3, "200"), "while the others are offered and taken as ever: " + JSON.stringify(b3));

    const none = await at(new Error("state down"));
    const c1 = await all(none, "opened"), c2 = await all(none, "closed");
    ok(every(c1, "400 railAccount") && every(c2, "200"), "with no word at all the carried flag stands as it did, its own refusal with it: " + JSON.stringify([c1, c2]));

    const silent = await at({ closed: true });
    ok(every(await all(silent, "opened"), "409 railDown"), "an account the live state says nothing of is read by its carried flag");

    for (const a of biz) if (a) a.maintenance = true;
    const bz = async (x) => (await x.three("tngbiz", null)).join(", ");
    const d1 = await bz(await at({ tngbiz: false })), d2 = await bz(await at({ tngbiz: true })), d3 = await bz(await at(new Error("state down")));
    ok(biz.every(Boolean) && d1 === "200, 200, 200" && d2 === "409 railDown, 409 railDown, 409 railDown" && d3 === "400 tngOff, 400 tngOff, 400 tngOff",
      "the business code, which its own key names, follows the same flags: " + JSON.stringify([d1, d2, d3]));

    /* the flags ride beside what the customer's page sent, never in it */
    const forged = await call(live.w.env, "/account/claim", live.s, Object.assign(claimOf("qr", "closed", ++n), { down: { closed: false } }));
    const forged2 = await call(none.w.env, "/account/claim", none.s, Object.assign(claimOf("qr", "opened", ++n), { down: { opened: false } }));
    ok(forged.status === 409 && forged2.status === 400, "a body carrying flags of its own opens nothing: " + forged.status + ", " + forged2.status);
  } finally {
    for (const l of lists) for (const k of ["opened", "closed", "steady"]) l.splice(l.findIndex((a) => a.key === k), 1);
    biz.forEach((a, i) => { if (a) { if (bizWas[i] === undefined) delete a.maintenance; else a.maintenance = bizWas[i]; } });
  }
}
