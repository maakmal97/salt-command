/* test/counter-friend-price.mjs: A PARTNER'S ORDER FOR A FRIEND IS QUOTED AND PLACED AT THE FRIEND'S FIGURE ON SALT COUNTER.
 * The sealed list of a partner carries, per product, friend: {sizes, grid} beside his own sizes and grid (tools/pricelist.mjs). The order sheet's
 * Who for chooses which the lines are read from: "A friend" reads the friend block, "Me" and nothing chosen read his own, and a list with no
 * friend block (every other associate) reads his own either way. Each check observes the real page in jsdom (test/counter-b-kit.mjs), and each is
 * proved red by its own mutation (test/counter-friend-price.mutations.json). Every code and figure is invented.
 *   1  a partner choosing a friend sees and places the friend's figure; choosing me places his own; before choosing, his own
 *   2  an associate whose list has no friend block places his own figure either way
 *   3  a 409 (prices moved) with a friend block reads the line again at the friend's figure, and Place then sends it
 *   4  the sheet's text, for a friend, carries no Median, partner or level
 *   5  Order again on a friend's order quotes the friend's figure, on Home and on the order's screen; on his own order, his own. Home has one
 *      row, the newest order's, so two page openings (27 Dec 2026)
 *   6  and places it: the body sent when a friend's order is placed again, and the Join of a group order for a friend, are at the friend's figure;
 *      the amend sheet of a friend's order quotes it
 *   7  the choice does not outlive its sheet: after a friend's order is closed in Change order, the next order asks who it is for and quotes his own
 *   8  choosing a friend never drops a size only his own figures hold: switching back to me, or a group order, still quotes it */
import { open, LIST, ord, done, ago, grid, txt, until, startAt, kl } from "./counter-b-kit.mjs";
import * as C from "../tools/stmt-crypto.mjs";

const gridAt = (rate) => { const g = grid(); return Object.assign({}, g, { p: g.p.map((_, i) => +((0.5 + i * 0.25) * (0.5 + i * 0.25 <= 5 ? rate : rate - 2)).toFixed(2)) }); };
/* the list with the friend block on salt: his own 100 a unit, the friend's 90 */
const friendList = (digest = "d".repeat(64), own = 100, fr = 90, thin = false) => {
  const l = LIST(); l.digest = digest;
  const salt = l.products[0];
  salt.sizes = [{ q: 1, price: own }, { q: 2.5, price: own * 2.5 }, { q: 5, price: own * 5 }, { q: 10, price: own * 9.8 }];
  salt.grid = gridAt(own);
  salt.friend = { sizes: [{ q: 1, price: fr }, { q: 2.5, price: fr * 2.5 }, { q: 5, price: fr * 5 }, { q: 10, price: fr * 9.8 }], grid: gridAt(fr) };
  if (thin) salt.friend = { sizes: [{ q: 1, price: fr }, { q: 2.5, price: fr * 2.5 }], grid: null };   /* the friend block lacks the 10 unit size his own list holds */
  return l;
};
const rmOf = (n) => Number(n).toFixed(2);

export async function run({ ok, pageWork }) {
  const pages = [];
  const mk = async (o) => { const p = await open(Object.assign({ ok, pageWork }, o)); pages.push(p); return p; };
  const toSheet = async (p) => { p.d.querySelector('button[data-t="order"]').click(); await p.settle(); await startAt(p, "salt", 1); };
  const toSheetAt = async (p, q) => { p.d.querySelector('button[data-t="order"]').click(); await p.settle(); await startAt(p, "salt", q); };
  const pickFor = async (p, k) => { const b = p.d.querySelector('#osheet [data-k="for:' + k + '"]'); if (!b) throw new Error("no Who for choice"); b.click(); await p.settle(); };
  const foot = (p) => txt(p.d.querySelector("#osheet .ototal"));
  const lineAmt = (p) => txt(p.d.querySelector("#osheet [data-sheet-lines] .amb-row"));
  const place = async (p) => {
    const way = p.d.querySelector('#osheet [data-k="mode:0"]'); if (way && !p.d.querySelector('#osheet [data-k^="mode:"][aria-pressed="true"]')) { way.click(); await p.settle(); }
    p.d.getElementById("oGo").click(); await p.settle();
    p.d.getElementById("oPlace").click(); await p.settle();
  };
  try {
    /* ---- 1: a partner's friend figure */
    const A = await mk({ assoc: true, list: friendList() });
    await toSheet(A);
    const before = [foot(A), lineAmt(A)];
    await pickFor(A, 1);
    const asFriend = [foot(A), lineAmt(A)], textFriend = txt(A.d.getElementById("osheet"));
    ok(before.every((s) => s.includes("100.00")) && asFriend.every((s) => s.includes("90.00") && !s.includes("100.00")),
      "1 before Who for is answered the sheet quotes his own 100.00, and for a friend the friend's 90.00, in the foot and on the line: " + JSON.stringify([before, asFriend]));
    await place(A);
    const pf = A.st.posts[0];
    ok(A.st.posts.length === 1 && !!pf && pf.forFriend === true && pf.total === 90 && pf.unit === 90 && pf.qty === 1,
      "1 Place for a friend sends the friend's total and unit and says it is for a friend: " + JSON.stringify(A.st.posts));
    /* him: choose me, and his own figure goes */
    await toSheet(A);
    await pickFor(A, 0);
    const asMe = foot(A);
    await place(A);
    const pm = A.st.posts[1];
    ok(asMe.includes("100.00") && !!pm && pm.forFriend === false && pm.total === 100 && pm.unit === 100,
      "1 choosing me quotes and places his own 100.00: " + JSON.stringify([asMe, pm]));

    /* ---- 2: no friend block, his own either way */
    const N = await mk({ assoc: true, list: LIST() });
    await toSheet(N);
    await pickFor(N, 1);
    const nf = foot(N);
    await place(N);
    const pn = N.st.posts[0];
    ok(nf.includes("100.00") && !!pn && pn.forFriend === true && pn.total === 100 && pn.unit === 100,
      "2 an associate whose list has no friend block is quoted and places his own 100.00 for a friend too: " + JSON.stringify([nf, pn]));

    /* ---- 3: a 409 re-quote reads the friend's figure again, and Place sends it */
    const ck = await C.contentKey("test-secret", "abcd-efgh");
    const moved = friendList("e".repeat(64), 105, 95);
    const sealed = Object.assign({ at: moved.at, week: moved.week.monday, digest: moved.digest }, await C.encryptWith(ck, JSON.stringify(moved)));
    const M = await mk({ assoc: true, list: friendList() });
    const realFetch = M.w.fetch; let stale = true;
    M.w.fetch = async (path, init) => String(path) === "/orders" && init && init.method === "POST" && stale
      ? (stale = false, { ok: false, status: 409, json: async () => ({ ok: false, error: "prices moved", code: "pricesMoved", prices: sealed }) })
      : realFetch(path, init);
    await toSheet(M);
    await pickFor(M, 1);
    await place(M);
    const warn = txt(M.d.querySelector("#osheet .amb-notice--warn") || M.d.getElementById("osheet"));
    ok(M.st.posts.length === 0 && /95\.00/.test(warn) && /90\.00/.test(warn) && !/105\.00/.test(txt(M.d.getElementById("osheet"))),
      "3 after a 409 the friend's line reads again at the friend's 95.00 (was 90.00), never his own 105.00: " + warn);
    M.d.getElementById("oPlace").click(); await M.settle();
    const p3 = M.st.posts[0];
    ok(M.st.posts.length === 1 && !!p3 && p3.forFriend === true && p3.total === 95 && p3.unit === 95 && p3.digest === "e".repeat(64),
      "3 Place after the re-quote sends the friend's 95.00 under the new stamp: " + JSON.stringify(M.st.posts));

    /* ---- 4: no word of the decision on the sheet (the form and the check, for a friend) */
    const bad = /median|partner|level/i;
    const F2 = await mk({ assoc: true, list: friendList() });
    await toSheet(F2); await pickFor(F2, 1);
    const way = F2.d.querySelector('#osheet [data-k="mode:0"]'); if (way) { way.click(); await F2.settle(); }
    const formText = txt(F2.d.getElementById("osheet"));
    F2.d.getElementById("oGo").click(); await F2.settle();
    const checkText = txt(F2.d.getElementById("osheet"));
    ok(textFriend.length > 20 && formText.length > 20 && checkText.includes("90.00") && ![textFriend, formText, checkText].some((s) => bad.test(s)),
      "4 the sheet and its check for a friend name no Median, partner or level: " + JSON.stringify([bad.exec(textFriend), bad.exec(formText), bad.exec(checkText)]));

    /* ---- 5: Order again quotes the figure of the order it repeats */
    const FR = done("fr1", ago(5), { qty: 1, total: 90, forFriend: true }), MY = done("my1", ago(4), { qty: 1, total: 100 });
    const R = await mk({ assoc: true, list: friendList(), orders: [FR, MY] });
    /* Home repeats the newest order alone, so the friend's order is the newest on a second page */
    const RF = await mk({ assoc: true, list: friendList(), orders: [Object.assign({}, FR, { at: ago(3) }), MY] });
    const pills = (p) => [...p.d.querySelectorAll("#hAgain [data-hagain]")];
    const homeRows = [pills(R), pills(RF)].map((l) => l.map((b) => txt(b.closest(".amb-row"))));
    ok(homeRows[0].length === 1 && homeRows[1].length === 1 && homeRows[0][0].includes("100.00") && !homeRows[0][0].includes("90.00")
      && homeRows[1][0].includes("90.00") && !homeRows[1][0].includes("100.00"),
      "5 Home's Order again row quotes 100.00 where his own order is the newest, and 90.00 where the friend's is: " + JSON.stringify(homeRows));
    R.d.querySelector('button[data-t="order"]').click(); await R.settle();
    const note = async (id) => {
      const row = R.d.querySelector('#pOrder [data-row="' + id + '"]');
      if (!row) { const later = R.d.querySelector("#pOrder .olater"); if (later) later.click(); await until(() => R.d.querySelector('#pOrder [data-row="' + id + '"]'), 60); }
      R.d.querySelector('#pOrder [data-row="' + id + '"]').click(); await until(() => R.d.querySelector('#pOrder .oscreen[data-order="' + id + '"]'), 60);
      return txt(R.d.querySelector('#pOrder .oscreen[data-order="' + id + '"] .oagain .onote'));
    };
    const nFr = await note("fr1");
    R.d.querySelector('#pOrder [data-k="back"], #pOrder .oback') && R.d.querySelector('#pOrder [data-k="back"], #pOrder .oback').click();
    await R.settle();
    const nMy = await note("my1");
    ok(nFr.includes("90.00") && nMy.includes("100.00"), "5 an order's own screen quotes Order again at 90.00 for the friend's order and 100.00 for his own: " + JSON.stringify([nFr, nMy]));

    /* ---- 6: the body sent when a friend's order is placed again, a group order joined for a friend, and the amend sheet's quote */
    const pill = pills(RF)[0];
    const b0 = RF.st.posts.length;
    if (pill) { pill.click(); await RF.settle(); }
    const goAgain = RF.d.getElementById("oPlace") || null;
    if (goAgain) { goAgain.click(); await RF.settle(); }
    const pa = RF.st.posts[b0];
    ok(!!goAgain && RF.st.posts.length === b0 + 1 && pa.forFriend === true && pa.total === 90 && pa.unit === 90 && pa.qty === 1,
      "6 Order again on a friend's order sends the friend's 90.00, for a friend: " + JSON.stringify(RF.st.posts.slice(b0)));
    const joins = [];
    const poolOn = (p, pool) => {
      const real = p.w.fetch;
      p.w.fetch = async (path, init) => {
        const u = String(path), m = (init && init.method) || "GET", r = (x) => ({ ok: true, status: 200, json: async () => x });
        if (u === "/pools" && m === "GET") return r({ ok: true, pools: [pool] });
        if (u.startsWith("/pools/") && u.endsWith("/join") && m === "POST") { joins.push(JSON.parse(init.body)); return r({ ok: true, order: { id: "20261204050000-jjjj" } }); }
        return real(path, init);
      };
    };
    const pool = (q) => ({ id: "p20261204000000-aaaa", kind: "pool", product: "salt", q, target: 20, state: "open", unitsIn: 4, joined: null, closesOn: kl(5) });
    const G = await mk({ assoc: true, list: friendList() });
    poolOn(G, pool(2.5)); await G.tick();
    G.d.querySelector("[data-pool-join]").click(); await G.settle();
    await pickFor(G, 1);
    G.d.getElementById("oGo").click(); await G.settle();
    G.d.getElementById("oPlace").click(); await G.settle();
    ok(joins.length === 1 && joins[0].forFriend === true && joins[0].q === 2.5 && joins[0].total === 225 && joins[0].unit === 90,
      "6 a group order joined for a friend sends the friend's 225.00 and 90.00 a unit: " + JSON.stringify(joins));
    const AM = await mk({ assoc: true, list: friendList(), orders: [ord("am1", "placed", ago(1), { qty: 1, total: 90, forFriend: true })] });
    AM.d.querySelector('button[data-t="order"]').click(); await AM.settle();
    AM.d.querySelector('#pOrder [data-row="am1"]').click(); await until(() => AM.d.querySelector('#pOrder .oscreen[data-order="am1"]'), 60);
    const chg = [...AM.d.querySelectorAll("#pOrder .oscreen button")].find((b) => /Change order/.test(b.textContent));
    chg.click(); await AM.settle();
    const figs = [...AM.d.querySelectorAll("#osheet .amb-option__figure")].map((x) => txt(x));
    ok(figs.length > 0 && figs.includes("90.00") && !figs.includes("100.00"),
      "6 the amend sheet of a friend's order quotes the friend's 90.00 a unit, never his own: " + JSON.stringify(figs));

    /* ---- 7: the choice does not outlive its sheet */
    AM.d.querySelector('#osheet [data-k="close"]').click(); await AM.settle();
    await startAt(AM, "salt", 1);
    const asked = AM.d.querySelector('#osheet [data-k^="for:"][aria-pressed="true"]');
    ok(!asked && !AM.d.getElementById("oPlace") && foot(AM).includes("100.00") && !foot(AM).includes("90.00"),
      "7 after a friend's order is closed in Change order, the next order asks who it is for and quotes his own 100.00 until he chooses: " + JSON.stringify([!!asked, foot(AM)]));
    await pickFor(AM, 1);
    ok(foot(AM).includes("90.00"), "7 and choosing a friend then quotes 90.00: " + foot(AM));

    /* ---- 8: a size only his own figures hold stays through the choice of a friend */
    const T = await mk({ assoc: true, list: friendList(undefined, 100, 90, true) });
    await toSheetAt(T, 10);
    await pickFor(T, 1);
    await pickFor(T, 0);
    ok(foot(T).includes("980.00"), "8 a basket line of 10 units, which the friend figures do not price, is still his own 980.00 after choosing a friend and then me: " + foot(T));
    const joins8 = joins.length;
    const T2 = await mk({ assoc: true, list: friendList(undefined, 100, 90, true) });
    poolOn(T2, pool(10)); await T2.tick();
    T2.d.querySelector("[data-pool-join]").click(); await T2.settle();
    await pickFor(T2, 1);
    await pickFor(T2, 0);
    T2.d.getElementById("oGo").click(); await T2.settle();
    const pl = T2.d.getElementById("oPlace"); if (pl) { pl.click(); await T2.settle(); }
    ok(!!pl && joins.length === joins8 + 1 && joins[joins8].q === 10 && joins[joins8].total === 980 && joins[joins8].forFriend === false,
      "8 a group order of 10 units, chosen for a friend and then for me, still joins at his own 980.00: " + JSON.stringify(joins.slice(joins8)));
  } finally { for (const p of pages) p.close(); }
}
