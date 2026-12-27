/* test/pay-last.mjs: THE PAY SHEET OPENS ON THE ACCOUNT THEY LAST SENT TO (his yes of 27 Dec 2026, over his D8, under which no account was chosen for them).
 *
 * The last used is read off their own claims, on an order or on the account, waiting or received: never one he has not found, never a line he entered, never cash. It is applied only once
 * GET /pay/accounts has answered and says that account can be drawn on that way, so a suspended account, one it gives nothing for, a read that failed and a first payment all open the whole
 * sheet with nothing chosen, as before. With it applied the sheet is short: that account and Last used, its details, I have paid lit; the way, how much and the account are a row each, and
 * each opens its question where it stands. What is sent is the same claim.
 *
 * EVERY NUMBER, NAME AND CODE HERE IS INVENTED (test/pay-number.mjs holds the source to it). Each check was proved red by its own mutation: test/pay-last.mutations.json. */
const DIG = (...p) => p.join("");
const UN = "abcd-efgh", BUILD = "b".repeat(16);

export async function run({ ok, pageWork }) {
  const { landingPage } = await import("../stmt/page.js"), { PAY_ACCOUNTS } = await import("../stmt/pay.js");
  const PC = await import("../stmt/paycodes.js"), TXF = await import("../tools/testfix.mjs"), CR = await import("../tools/stmt-crypto.mjs");
  const { JSDOM } = await import("jsdom"), { webcrypto } = await import("node:crypto");
  const SHAPED = PC.shapeAccounts(TXF.invented().accounts, PAY_ACCOUNTS);
  const ALL = { maybank: SHAPED.maybank, instapay: SHAPED.instapay, ambank: { number: DIG("5550", "9999", "0001") } };
  const kl = (k) => new Date(Date.now() + 8 * 3600e3 + k * 864e5).toISOString().slice(0, 10), iso = (d) => new Date(Date.now() - d * 864e5).toISOString();
  const t = (e) => { if (!e) return ""; const c = e.cloneNode(true); c.querySelectorAll("svg").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
  const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return f(); };
  const J = JSON.stringify, wins = [];
  /* a claim on the account, and an order holding one: `d` days ago, by a way, into an account, and how it stands */
  const claim = (d, method, account, state = "received", extra = {}) => Object.assign({ id: "a-" + d, at: iso(d), kind: "account", amount: 10, method, account, state, claim: state }, extra);
  const order = (id, d, pays, extra = {}) => Object.assign({ id, u: UN, at: iso(d), status: "done", product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, paid: 100, moved: 1, movedOn: kl(-d), mode: "collect", msgs: [],
    history: [{ at: iso(d), status: "placed", by: "customer" }], payments: pays }, extra);
  const paid = (d, method, account, state = "received", extra = {}) => Object.assign({ at: iso(d), amount: 100, method, account }, state ? { claim: state } : {}, extra);

  const open = async ({ claims = [], orders = [], accounts = ALL, down = null, fail = false, held = false } = {}) => {
    const pass = "fixture-pass-pl", ck = await CR.contentKey("test-secret", UN), row = { date: kl(-3), since: kl(-1), gotOn: kl(-1), due: kl(2), late: false, rm: 85, whole: 85, product: "salt", qty: 1, got: 1, resale: false, goods: 85, deliv: 0, less: 0, rate: 85 };
    const pay = { term: 1, hide: 3, lock: 4, window: 60, now: { rm: 85, due: row.due, parts: [row] }, overdue: { rm: 0, parts: [] }, coming: { rm: 0, parts: [] } };
    const stamped = { at: new Date(Date.now() - 6e4).toISOString(), body: "<p>Live</p>", owed: 85, pay, buildId: BUILD };
    const body = { ok: true, wrap: await CR.wrapKey(pass, ck), session: "sess-pl", liveStatus: "current", live: Object.assign({ at: stamped.at, buildId: BUILD }, await CR.encryptWith(ck, J(stamped))),
      env: await CR.encryptWith(ck, J({ statements: [] })) };
    const posts = [], slow = []; let work, let_go = null, failing = fail; const gate = held ? new Promise((r) => { let_go = r; }) : null;
    const dom = new JSDOM(landingPage(UN, "npl", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.open = () => null; win.HTMLCanvasElement.prototype.getContext = () => null;
      const st = win.setTimeout.bind(win); win.setTimeout = (f, ms, ...a) => { if (ms === 4000) { slow.push(f); return 1; } return st(f, ms, ...a); };   /* the wait the sheet gives an answer, run by the check */
      win.fetch = async (path, init) => {
        const p = String(path), m = (init && init.method) || "GET", res = (status, j) => ({ ok: status === 200, status, json: async () => j });
        if (m === "POST" && /claim$|\/pay$|\/method$/.test(p)) { posts.push([p, JSON.parse(init.body)]); return res(200, { ok: true, claim: { id: "c1" }, order: orders[0] }); }
        if (p === "/open" || p === "/account") return res(200, body);
        if (p === "/orders" && m === "GET") return res(200, { ok: true, orders: JSON.parse(J(orders)), claims: JSON.parse(J(claims)) });
        if (p === "/pay/accounts") { if (gate) await gate; return failing ? res(500, { ok: false }) : res(200, down ? { ok: true, accounts, down } : { ok: true, accounts }); }
        return res(404, { ok: false });
      };
      work = pageWork(win);
    } });
    wins.push(dom.window); const w = dom.window, d = w.document;
    d.getElementById("un").value = UN; d.getElementById("pw").value = pass;
    d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    await until(() => !d.getElementById("tabs").hidden && !!d.getElementById("payNow")); if (!held) await work.quiet();   /* the accounts are asked for as the page opens, so a held answer would keep it from quiet */
    const id = (x) => d.getElementById(x), way = (v) => { const r = d.querySelector('#payBody input[name="payHow"][value="' + v + '"]'); if (!r) return; r.checked = true; r.dispatchEvent(new w.Event("change", { bubbles: true })); };
    /* what the sheet stands on, read off the page: the account's row, the questions drawn, the details, the rows to change it, and the foot */
    const see = () => ({ into: t(id("payIntoRow")), select: id("payIntoSel") ? id("payIntoSel").value : null, ways: [...d.querySelectorAll("#payBody input[name=payHow]")].map((r) => r.value + (r.checked ? "*" : "")).join(),
      part: !!d.querySelector("#payBody .payseg"), code: !!d.querySelector("#payBody .amb-codeframe, #payBody .paycode"), rows: [...d.querySelectorAll("#payBody .payref > .amb-plate__row")].map((r) => r.id).join(),
      other: t(id("payWayRow")), some: t(id("payPartRow")), cap: t(d.querySelector("#payFoot .paycap")), go: t(id("payGo")) + (id("payGo").disabled ? " off" : "") });
    return { w, d, id, t, see, way, posts, slow, let_go: () => let_go(), breaks: () => { failing = true; }, quiet: () => work.quiet(), pay: async () => { id("payNow").click(); await work.quiet(); return see(); } };
  };
  const WHOLE = (s) => s.into === "" && s.select === "" && s.ways === "transfer*,qr,jompay" && s.part && s.other === "" && s.some === "" && s.rows === "payAmtRow,payRef" && s.go === "I have paid off" && s.cap === "Choose which of our accounts to pay into.";

  try {
    /* ---- 1: the short sheet, on the newest of an order's claim and the account's */
    const A = await open({ claims: [claim(9, "transfer", "maybank"), claim(20, "jompay", "instapay")], orders: [order("20261101100000-pl1", 30, [paid(30, "qr", "instapay")])] });
    const a = await A.pay(), kids = [...A.id("payBody").children], at = (q) => kids.findIndex((n) => n.matches(q) || !!n.querySelector(q));
    const seq = ["#payIntoRow", "#payAcctNo", "#payWayRow", "#payPartRow", "#payWhat"].map(at);
    ok(a.into === "MaybankLast used" && a.ways === "" && a.select === null && !a.part && a.rows === "payAcctNo,payAmtRow,payRef" && a.other === "Pay another wayCode or JomPAY" && a.some === "Pay part of it" && a.go === "I have paid" && a.cap === "",
      "the sheet opens on where they last sent to, said to be the last used: that account's number, the amount and the reference, I have paid lit, and the way, how much and the account a row each: " + J(a));
    ok(seq.every((n, i) => n >= 0 && (i === 0 || n >= seq[i - 1])) && t(A.id("payBody").querySelector(".amb-settings__head")) === "Pay into" && A.id("payWhat").getAttribute("aria-expanded") === "false"
      && kids[0].matches(".payfor.amb-vh") && t(kids[0]) === "To pay now" && t(A.id("payT")) === "Pay 85.00",
      "in his order: Pay into, its details, what is theirs to change, then What this pays, shut; the figure is the title and what it is for is kept for a reader: " + J([seq, kids[0].className]));
    A.id("payGo").click(); await A.quiet();
    A.id("paySent").click(); await until(() => A.posts.length === 1);
    ok(A.posts.length === 1 && A.posts[0][0] === "/account/claim" && A.posts[0][1].amount === 85 && A.posts[0][1].method === "transfer" && A.posts[0][1].account === "maybank" && !!A.posts[0][1].rid
      && Object.keys(A.posts[0][1]).sort().join() === "account,amount,method,rid",
      "and what is sent, after Did you send, is the claim as it was: the amount, the way, the account and a request id, no more: " + J(A.posts));

    /* ---- 2: which claim is the last */
    const got = async (o) => { const p = await open(o), s = await p.pay(); return s.into + "|" + s.rows.split(",")[0] + "|" + (s.code ? "code" : ""); };
    const B = { order: await got({ claims: [claim(9, "transfer", "maybank")], orders: [order("20261101100000-pl2", 2, [paid(2, "qr", "instapay", "waiting")])] }),
      jompay: await got({ claims: [claim(1, "jompay", "instapay"), claim(9, "transfer", "maybank")] }) };
    ok(B.order === "InstapayLast used|payAmtRow|code" && B.jompay === "InstapayLast used|payBiller|",
      "the newest wins whichever place it was sent on, waiting or received, and its way comes with it: a code is drawn as the code, JomPAY as its biller code: " + J(B));
    const older = [claim(9, "transfer", "maybank")], skip = {
      lost: await got({ claims: [claim(1, "transfer", "ambank", "notfound"), ...older] }), his: await got({ claims: [claim(1, "transfer", "ambank", "received", { by: "desk" }), ...older] }),
      entered: await got({ claims: older, orders: [order("20261101100000-pl3", 1, [paid(1, "transfer", "ambank", null)])] }), cash: await got({ claims: older, orders: [order("20261101100000-pl4", 1, [paid(1, "cod", null, null, { by: "desk" })])] }) };
    ok(Object.values(skip).every((x) => x === "MaybankLast used|payAcctNo|"),
      "one he has not found, a line he entered, a payment that is no claim of theirs and cash are passed over for the one before: " + J(skip));

    /* ---- 3: nothing chosen for them, the whole sheet, wherever the last used cannot be drawn */
    const last = [claim(2, "transfer", "maybank")], whole = {};
    for (const [k, o] of Object.entries({ first: {}, suspended: { claims: last, down: { maybank: true } }, gone: { claims: last, accounts: { instapay: ALL.instapay, ambank: ALL.ambank } }, otherway: { claims: [claim(2, "qr", "ambank")] }, onlylost: { claims: [claim(2, "transfer", "maybank", "notfound")] } }))
      whole[k] = await (await open(o)).pay();
    ok(Object.values(whole).every(WHOLE),
      "a first payment, an account suspended since, one that gives nothing now, one no longer on that way and a history of nothing found all open the whole sheet, Transfer first and no account chosen: "
      + J(Object.fromEntries(Object.entries(whole).map(([k, s]) => [k, WHOLE(s) || s]))));
    const F = await open({ claims: last, fail: true }), f = await F.pay();
    ok(f.into === "" && f.part && f.ways === "transfer*,qr" && !!F.id("payNone") && f.go === "I have paid off" && !/Last used/.test(t(F.id("payBody"))),
      "and accounts that could not be read leave the whole sheet and its own words, never an account from memory: " + J(f));

    /* read once, then not a second time: what was read is over a minute old, so it is no word on whether that account still stands */
    const K = await open({ claims: last }), k1 = await K.pay(); K.id("payX").click(); await K.quiet();
    K.breaks(); const real = K.w.Date.now.bind(K.w.Date); K.w.Date.now = () => real() + 12e4;
    const k2 = await K.pay();
    ok(k1.into === "MaybankLast used" && WHOLE(k2), "and so does a later read that fails, though the accounts were read before: " + J([k1.into, k2]));

    /* ---- 4: while the answer is on its way, and when it does not come */
    const S = await open({ claims: last, held: true }); S.id("payNow").click(); await until(() => S.slow.length > 0);
    const wait = S.see(), n0 = S.slow.length; S.let_go(); await S.quiet(); const came = S.see();
    ok(wait.into === "" && wait.ways === "" && !wait.part && wait.go === "I have paid off" && wait.cap === "Finding the account you last used." && n0 === 1 && came.into === "MaybankLast used" && came.go === "I have paid",
      "while the accounts are being read the sheet says it is finding the account they last used, draws no question it would take away, and then opens short: " + J([wait, came]));
    const L = await open({ claims: last, held: true }); L.id("payNow").click(); await until(() => L.slow.length > 0);
    L.slow.forEach((g) => g()); const slow = L.see(); L.way("qr"); L.let_go(); await L.quiet(); const after = L.see();
    ok(slow.ways === "transfer*,qr" && slow.part && slow.go === "I have paid off" && after.into === "" && after.ways === "transfer,qr*,jompay" && after.select === "" && after.go === "I have paid off",
      "an answer slow to come holds nobody: the whole sheet stands, and what they chose on it is never moved when the answer lands: " + J([slow, after]));

    /* ---- 5: what is theirs to change opens where it stands */
    const C = await open({ claims: last }); await C.pay();
    C.id("payWayRow").click(); const w1 = C.see(), f1 = C.d.activeElement && C.d.activeElement.value;
    C.way("qr"); const w2 = C.see();
    ok(w1.ways === "transfer*,qr,jompay" && w1.other === "" && w1.select === "maybank" && w1.go === "I have paid" && f1 === "transfer" && w2.ways === "transfer,qr*,jompay" && w2.select === "maybank" && !/Last used/.test(t(C.id("payBody")))
      && w2.code && /come back here/.test(w2.cap),
      "Pay another way opens the ways with the one they use chosen and in focus; another way is theirs, no longer called the last used, and its steps are told: " + J([w1, f1, w2]));
    const D = await open({ claims: last }); await D.pay();
    D.id("payPartRow").click(); const p1 = D.see(), f2 = D.d.activeElement && D.d.activeElement.id, amt = D.id("payAmt");
    if (amt) amt.value = "30"; if (amt) amt.dispatchEvent(new D.w.Event("input", { bubbles: true })); const p2 = D.see();
    D.id("payGo").click(); await D.quiet(); if (D.id("paySent")) D.id("paySent").click(); await until(() => D.posts.length === 1, 60);
    ok(p1.part && p1.some === "" && p1.go === "I have paid off" && p1.cap === "Say how much you are paying, up to 85.00." && f2 === "payAmt" && p1.into === "MaybankLast used" && p2.go === "I have paid" && t(D.id("payT")) !== ""
      && D.posts.length === 1 && D.posts[0][1].amount === 30 && D.posts[0][1].account === "maybank",
      "Pay part of it opens the amount and puts them in it, the account standing; what they type is what is sent: " + J([p1, f2, p2, D.posts]));
    const E = await open({ claims: last }); await E.pay();
    E.id("payIntoRow").click(); const i1 = E.see(), f3 = E.d.activeElement && E.d.activeElement.id, sel = E.id("payIntoSel");
    sel.value = "ambank"; sel.dispatchEvent(new E.w.Event("change", { bubbles: true })); const i2 = E.see();
    ok(i1.select === "maybank" && f3 === "payIntoSel" && i1.ways === "" && i2.select === "ambank" && i2.rows === "payAcctNo,payAmtRow,payRef" && i2.go === "I have paid" && !/Last used/.test(t(E.id("payBody"))),
      "the account's row opens his accounts with that one chosen and in focus, and another is never called the last used: " + J([i1, f3, i2]));
    const lone = await open({ claims: last, accounts: { maybank: { number: ALL.maybank.number } } }), l = await lone.pay();
    ok(l.into === "MaybankLast used" && lone.id("payIntoRow").tagName === "DIV" && l.other === "" && l.some === "Pay part of it",
      "with one account and one way there is nothing to choose, so its row is no control and no other way is offered: " + J([l, lone.id("payIntoRow").tagName]));

    /* ---- 6: an order's sheet keeps cash within reach, and says why where it is not offered */
    const cashOf = async (extra) => { const p = await open({ claims: last, orders: [order("20261225100000-plc", 1, [], Object.assign({ status: "acknowledged", paid: 0, moved: 0, movedOn: null }, extra))] });
      p.d.querySelector('button[data-t="order"]').click(); await p.quiet(); p.d.querySelector('#pOrder [data-row="20261225100000-plc"]').click(); await p.quiet();
      const b = p.d.querySelector("#pOrder .oscreen [data-part=act] .amb-pill, #pOrder .oscreen .amb-foot .amb-pill"); if (b) b.click(); await p.quiet(); return p; };
    const G = await cashOf({}), g = G.see(); if (G.id("payWayRow")) G.id("payWayRow").click(); G.way("cod"); const g2 = G.see();
    ok(g.into === "MaybankLast used" && g.other === "Pay another wayCode, JomPAY or Cash" && !/amb-vh/.test(G.id("payBody").querySelector(".payfor").className) && /cod\*/.test(g2.ways) && g2.go === "Pay cash on collection" && g2.into === "" && g2.some === "",
      "on an order the sheet still says which order, names Cash among the other ways, and choosing it is one tap more: " + J([g, g2]));
    const H = await cashOf({ prepay: true }), h = H.see(); if (H.id("payWayRow")) H.id("payWayRow").click();
    const off = H.d.querySelector('#payBody input[name="payHow"][value="cod"]');
    ok(h.other === "Pay another wayCode or JomPAY" && !!off && off.disabled && /paid in advance/.test(t(off.closest("label"))),
      "and one paid in advance never names Cash, whose reason stands with the ways: " + J([h, off && t(off.closest("label"))]));

    /* ---- 7: the practice accounts hold a case of it, and a fixture without one is red by its line */
    const line = TXF.FEATURES.map(([n]) => n).find((n) => /Pay opens short/.test(n)), all = TXF.buildAll(new Date());
    const none = TXF.missing(Object.fromEntries(Object.entries(all).map(([k, x]) => [k, Object.assign({}, x, { pay: Object.assign({}, x.pay, { accounts: [] }) })])));
    ok(!!line && !TXF.missing(all).includes(line) && none.includes(line), "a practice account opens Pay on the account it last sent to, and one whose details are gone is a miss: " + J([line, TXF.missing(all)]));
  } finally { wins.forEach((w) => w.close()); }
}
