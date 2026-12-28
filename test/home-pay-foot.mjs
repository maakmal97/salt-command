/* test/home-pay-foot.mjs: HOME LEADS WITH THE ONE ACTION (Phase 7a of the Salt Admin and Counter redesign; since 27 Dec 2026 in the page, his yes to the picture of it).
 *
 * On the customer's Home, To pay now is one figure, one line that says what it is for, and the one filled Pay straight under it. It stood in a foot, or in the bar over the
 * tabs, and both are gone: nothing floats over Home. The rows a thing due are the pay sheet's What this pays. Where no Pay is drawn, all of it sent already or his read-only
 * view, no sheet can show them, so they stand on Home, three and the rest folded behind "N more". Every rule of the pay terms holds as it did: the V5 stages (a locked account
 * greys the rest of Home and leaves To pay now live), D7 and D8 (every Pay opens the one sheet, asked on return), the loss colour for what is overdue. Every assertion observes a
 * signed-in page's window, its markup and the cascade jsdom runs (jsdom 31 answers width queries for its own fixed 1024x768 window). Each check below was proved red by its own
 * mutation (test/home-pay-foot.mutations.json, run with tools/section.mjs). Every code, name and password here is invented.
 *   1  the markup: Home's two stacks as served, no foot and nothing over the tabs, and no Pay until something is owed
 *   2  something owed: the figure, the one line, the one Pay straight under it, and no row on Home
 *   3  nothing owed, or all of it already sent: no Pay is drawn
 *   4  the Pay opens the pay sheet on the whole invoice, every line and not three
 *   5  with no Pay, three rows are drawn and no fold; four or more draw three, then "N more" with the right count, shut
 *   6  the fold opens the rest, and stays as it was across a redraw
 *   7  the V5 lock greys the rest of Home and leaves To pay now live, with the one Pay opening the sheet
 *   8  the one line of one thing due: its size by its mark's name, a friend's said to be one, a reward's part said, and overdue in the loss colour
 *   9  a tap is 44px: the Pay and the pill that opens the rest
 *  10  the practice accounts hold a case of the fold, and a fixture without one is red by its line */
import { webcrypto } from "node:crypto";

const BUILD = "a".repeat(16);

export async function run({ ok, pageWork }) {
  const { landingPage, MON3 } = await import("../stmt/page.js");
  const C = await import("../tools/stmt-crypto.mjs");
  const W = await import("../stmt/words.js");
  const { JSDOM } = await import("jsdom");

  /* ---- fixtures: days in Kuala Lumpur, words read off the page, a bounded poll for a state */
  const kl = (n) => new Date(Date.now() + 8 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
  const t = (e) => { if (!e) return ""; const c = e.cloneNode(true); c.querySelectorAll("svg").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
  const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return f(); };
  const money = (n) => n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  /* a part the publish sealed: goods with them on credit, inside the term, its date older the lower its number, so the oldest comes first */
  const part = (i, extra = {}) => Object.assign({ date: kl(-9 + i), since: kl(-1), due: kl(2), late: false, rm: 100 + i, whole: 100 + i, product: "salt", qty: 1 + i, got: 1 + i, gotOn: kl(-1),
    resale: false, goods: 100 + i, deliv: 0, less: 0, rate: 100 }, extra);
  const parts = (n) => Array.from({ length: n }, (_, i) => part(i));
  const wins = [];
  /* a customer's page, signed in on an invented account whose live document holds `list` as To pay now */
  const open = async ({ list, claims = [], stages = { term: 1, hide: 3, lock: 4, window: 60 } }) => {
    const u = "abcd-efgh", pass = "fixture-pass-7a", ck = await C.contentKey("test-secret", u);
    const sum = +list.reduce((s, p) => s + p.rm, 0).toFixed(2), late = list.filter((p) => p.late);
    const pay = Object.assign({}, stages, { now: { rm: sum, due: list.length ? list[0].due : null, parts: list },
      overdue: { rm: +late.reduce((s, p) => s + p.rm, 0).toFixed(2), parts: late }, coming: { rm: 0, parts: [] } });
    const stamped = { at: new Date(Date.now() - 3600e3).toISOString(), body: "<p>Live</p>", owed: sum, pay, buildId: BUILD };
    const body = { ok: true, wrap: await C.wrapKey(pass, ck), session: "sess-7a", liveStatus: "current",
      live: Object.assign({ at: stamped.at, buildId: BUILD }, await C.encryptWith(ck, JSON.stringify(stamped))),
      env: await C.encryptWith(ck, JSON.stringify({ statements: [{ issued: "2026-09-01", label: "September", body: "<p>Statement</p>" }] })),
      prices: await C.encryptWith(ck, JSON.stringify({ at: new Date().toISOString(), week: { monday: kl(0), label: "This week" },
        products: [{ product: "salt", unit: "unit", basis: "yours", rate: 95, orders: 3, sizes: [{ q: 1, price: 95 }, { q: 2, price: 180 }] }], soon: [] })) };
    let work;
    const dom = new JSDOM(landingPage(u, "nhf", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      if (!win.TextEncoder) win.TextEncoder = TextEncoder;
      if (!win.TextDecoder) win.TextDecoder = TextDecoder;
      win.scrollTo = () => {}; win.open = () => null;
      try { win.localStorage.setItem("salt-look", "tide"); } catch (e) { /* the look is kept, so its Sheet does not stand over the page this check reads */ }
      win.fetch = async (path, init) => {
        const p = String(path), m = (init && init.method) || "GET";
        const j = (p === "/open" || p === "/account") ? body : (p === "/orders" && m === "GET") ? { ok: true, orders: [], claims } : null;
        return { ok: !!j, status: j ? 200 : 404, json: async () => j || { ok: false } };
      };
      work = pageWork(win);
    } });
    wins.push(dom.window);
    const d = dom.window.document;
    d.getElementById("un").value = u; d.getElementById("pw").value = pass;
    d.getElementById("f").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
    await until(() => !d.getElementById("tabs").hidden && !!d.getElementById("pOrder").textContent && !d.getElementById("payHead").hidden);
    await work.quiet();
    return { w: dom.window, d, work, sum };
  };

  try {
    /* ---- 1: the markup, as served */
    const bare = new JSDOM(landingPage("abcd-efgh", "nhf0", null)).window.document;
    const home = bare.getElementById("pHome"), ids = (n) => [...n.children].map((x) => x.id).join(" ");
    const served = { cls: [...home.children].map((n) => n.className).join("|"), one: ids(home.children[0]), two: ids(home.children[1]), foot: !!bare.querySelector("#pHome .amb-foot, #homeFoot"),
      dock: [...bare.querySelector("#tabs .amb-dock").children].map((n) => n.tagName).join(), pay: !!bare.getElementById("payNow"), head: bare.getElementById("payHead").childNodes.length };
    ok(served.cls === "amb-stack|amb-stack" && /^(noticeCard|today) payHead hNeeds hAgain hThread$/.test(served.one) && served.two === "hMore" && !served.foot && served.dock === "NAV" && !served.pay && served.head === 0,
      "Home is served as what to pay, what needs them, ordering and messages, then More; it has no foot, nothing stands over the tabs, and no Pay is drawn until something is owed: " + JSON.stringify(served));

    /* ---- 2: something owed, five lines */
    const day = (iso) => { const x = new Date(iso + "T00:00:00Z"); return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][x.getUTCDay()] + " " + String(x.getUTCDate()).padStart(2, "0") + " " + MON3[x.getUTCMonth()] + " " + x.getUTCFullYear(); };
    const keep = " Pay within a day of receiving it to keep your price.";
    const five = await open({ list: parts(5) });
    const { d: D5 } = five, head = D5.getElementById("payHead"), pill = D5.getElementById("payNow"), said = head.querySelector("p.payline");
    const stat = head.querySelector(".amb-lede[data-now]"); /* the figure is Ambient's lede (amb-lede, its label and figure), where a stat tile stood */
    const fp = { label: t(stat && stat.querySelector(".amb-lede__label")), value: t(stat && stat.querySelector(".amb-lede__figure")), owing: !!stat && stat.getAttribute("data-now") === "owing",
      line: t(said), order: [...head.children].slice(0, 3).map((n) => n === stat ? "figure" : n.contains(said) ? "line" : n === pill ? "pay" : "?").join(), pill: t(pill), name: pill ? pill.getAttribute("aria-label") : "",
      pills: D5.querySelectorAll("#pHome .amb-pill:not(.amb-pill--quiet)").length, all: D5.querySelectorAll("#payNow").length, rows: head.querySelectorAll(".amb-row").length, foot: !!D5.querySelector("#pHome .amb-foot, #homeFoot, .amb-dock .amb-mini, .amb-dock #payNow") };
    ok(fp.label === "To pay now" && fp.value === money(five.sum) && fp.owing && fp.order === "figure,line,pay" && fp.line === "5 orders, the first: pay by " + day(kl(2)) + "." + keep
      && fp.pill === "Pay" && fp.name === "Pay " + money(five.sum) && fp.pills === 1 && fp.all === 1 && fp.rows === 0 && !fp.foot,
      "with something to pay, To pay now is its figure, one line that says how many and when the first is due, and the one filled Pay straight under it, its figure in its name; no row, no foot and no bar repeats it: " + JSON.stringify(fp));

    /* ---- L1 to L5, the phone look (Ambient 0.7.66 and 0.7.67): Home leads as Salt Admin does.
       The place's title leads (amb-hero--lead beside compact and title); To pay now is Ambient's lede, a label and one figure, straight in #payHead and in no
       card; where its lines are rows they stand on one card, never a ruled list; and the lede keeps the stack's one edge though #payHead takes no place */
    const hero5 = D5.querySelector("#tabs > .amb-screen > .amb-hero"), ttl5 = D5.getElementById("placeT");
    ok(!!hero5 && ["amb-hero--compact", "amb-hero--title", "amb-hero--lead", "amb-mesh"].every((c) => hero5.classList.contains(c)) && hero5.children.length === 2 && hero5.firstElementChild.matches("p.amb-hero__kicker#cKick") && hero5.lastElementChild === ttl5 && ttl5.tagName === "H1",
      "L1 the place's hero leads: compact, title and lead together, holding the title under its one small line: " + (hero5 && hero5.className));
    const kids5 = stat ? [...stat.children].map((c) => c.tagName + "." + c.className) : [];
    ok(!!stat && stat.tagName === "DIV" && stat.className === "amb-lede" && stat.parentNode === head && kids5.join() === "P.amb-lede__label,P.amb-lede__figure" && !stat.closest(".amb-card, .amb-tile, .amb-list")
      && !head.querySelector(".amb-stat") && head.querySelectorAll(".amb-lede").length === 1 && D5.querySelectorAll("#pHome .amb-lede").length === 1,
      "L2 To pay now is one lede, a label then one figure, straight in the head and in no card, and no stat tile stands there: " + kids5.join());
    /* all five sent already: no Pay, so no sheet to read the rows on, and they stand on Home */
    const claimAll = (n) => [{ id: "c-7a" + n, at: new Date().toISOString(), amount: +parts(n).reduce((s, p) => s + p.rm, 0).toFixed(2), method: "transfer", account: "maybank", state: "waiting", claim: "waiting" }];
    const all5 = await open({ list: parts(5), claims: claimAll(5) }), A5 = all5.d, ah = A5.getElementById("payHead"), ul5 = ah.querySelector(".hinv > ul"), lede5 = ah.querySelector(".amb-lede");
    ok(!!ul5 && ul5.className === "amb-list amb-list--card" && lede5.nextElementSibling === ul5.parentNode && [...ul5.children].every((li) => li.tagName === "LI" && li.classList.contains("amb-row")) && ul5.children.length === 6
      && ul5.lastElementChild.getAttribute("data-inv") === "sent" && !A5.getElementById("payNow") && !ah.querySelector(".payline"),
      "L3 with all of it sent there is no Pay and no line, and the invoice's rows stand on one card straight after the lede, what was sent the last, never a ruled list: " + (ul5 && ul5.className + " " + ul5.children.length));
    const css5 = [...landingPage("abcd-efgh", "nhf5", null).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
    ok(/(^|\})\s*#payHead > \.amb-lede \{ margin-inline: 0; \}/.test(css5) && /#payHead,[^{]*\{ display: contents; \}/.test(css5),
      "L4 the lede keeps the stack's one edge in the box that takes no place: the site layer says margin-inline 0 for it");
    /* L5 (the review's M1; Ambient 0.7.71): from 960px Home is two columns and the first is a third of the shell, where a sum of 12 characters broke in two at the
       lede's 48px; Ambient sets the figure at the large size in a split's column, and the page carries that rule (the measure itself is Ambient's audit) */
    ok(/\.amb-split > \.amb-stack \.amb-lede__figure \{ font-size: clamp\(var\(--amb-text-title2\), 45px, var\(--amb-text-large\)\); \}/.test(css5) && !!stat.closest(".amb-split > .amb-stack"),
      "L5 the page carries Ambient's rule for a lede in a split's column, and To pay now stands in one");

    /* ---- 5: three rows, then N more */
    const amt = (r) => t(r.querySelector(".amb-row__amount")), LI = '#payHead .hinv li:not([data-inv="sent"])';
    const more = A5.getElementById("invMore");
    const shown = { rows: [...A5.querySelectorAll(LI + ":not([hidden])")].map(amt), more: !!more, word: t(more), open: !!more && more.getAttribute("aria-expanded") === "true",
      rest: [...ah.querySelectorAll("li.invrest")].map((r) => amt(r) + (r.hidden ? "-" : "+")), quiet: !!more && more.classList.contains("amb-pill--quiet") };
    ok(shown.rows.join() === "100.00,101.00,102.00" && shown.more && shown.quiet && shown.word === "2 more" && !shown.open && shown.rest.join() === "103.00-,104.00-",
      "five lines are three rows, the oldest first, then a quiet pill reading 2 more, shut, the other two rows hidden: " + JSON.stringify(shown));
    ok(W.EN["inv.more"] === "{n} more" && shown.word === W.EN["inv.more"].replace("{n}", "2"), "and the count is a word by key, read off the table and not typed in the page");

    /* ---- 4: the Pay opens the one sheet on the whole invoice */
    if (pill) pill.click();
    const sheet = D5.getElementById("paySheet"), sb = D5.getElementById("payBody");
    /* the pay sheet's lines are the system's rows, kept in the page and shown by What this pays */
    const sheetRows = [...sb.querySelectorAll(".inv .amb-list > li")].map((r) => t(r.querySelector(".amb-row__amount")));
    ok(!sheet.hidden && t(D5.getElementById("payT")) === "Pay " + money(five.sum) && sheetRows.join() === "100.00,101.00,102.00,103.00,104.00",
      "the Pay opens the pay sheet, which draws all five lines whole and not three: " + JSON.stringify({ open: !sheet.hidden, title: t(D5.getElementById("payT")), sheetRows }));
    D5.getElementById("payX").click();

    /* ---- 6: the pill opens the rest, and stays as it was across a redraw (a return to the page reads the account again and redraws Home) */
    if (more) more.click();
    const mid = A5.getElementById("invMore"), opened = !!mid && mid.getAttribute("aria-expanded") === "true", restShown = [...A5.querySelectorAll("#payHead li.invrest:not([hidden])")].map(amt);
    A5.dispatchEvent(new all5.w.Event("visibilitychange"));
    await all5.work.quiet();
    const after = A5.getElementById("invMore"), restAfter = [...A5.querySelectorAll("#payHead li.invrest:not([hidden])")].map(amt);
    ok(opened && restShown.join() === "103.00,104.00" && !!after && after.getAttribute("aria-expanded") === "true" && restAfter.join() === "103.00,104.00" && t(after) === "2 more",
      "a tap on it opens the other two lines, and a return to the page, which draws Home again, leaves it open: " + JSON.stringify({ opened, restShown, restAfter }));

    /* ---- 9: a tap is 44px. A size reads its var() resolved, so each holds Ambient's token when its height moves with it, the
       token set on the control to a size nothing else uses, and stands 44px at least */
    const moves = (w, e, tok) => { if (!e) return false; e.style.setProperty(tok, "51px"); const v = w.getComputedStyle(e).minHeight; e.style.removeProperty(tok); return v === "51px"; };
    const tap = { pill: pill ? five.w.getComputedStyle(pill).minHeight : "(none)", more: after ? all5.w.getComputedStyle(after).minHeight : "(none)", pillToken: moves(five.w, pill, "--amb-pill-h"), moreToken: moves(all5.w, after, "--amb-tap"),
      block: !!pill && pill.classList.contains("amb-pill--block"), ownFoot: /\.payfoot|#homeFoot/.test(css5) };
    ok(tap.pillToken && tap.moreToken && parseFloat(tap.pill) >= 44 && parseFloat(tap.more) >= 44 && tap.block && !tap.ownFoot,
      "a tap is 44px both ways: the Pay, the full width of its column, and the pill that opens the rest hold Ambient's own sizes, and the page carries no foot rule of its own: " + JSON.stringify(tap));

    /* ---- 5 again: exactly three lines draw no fold, and four read 1 more */
    const three = await open({ list: parts(3), claims: claimAll(3) }), four = await open({ list: parts(4), claims: claimAll(4) });
    const rows3 = [...three.d.querySelectorAll(LI)].map(amt), rows4 = [...four.d.querySelectorAll(LI + ":not([hidden])")].map(amt), m4 = four.d.getElementById("invMore");
    ok(rows3.join() === "100.00,101.00,102.00" && !three.d.getElementById("invMore")
      && rows4.length === 3 && !!m4 && t(m4) === "1 more" && [...four.d.querySelectorAll("#payHead li.invrest")].map(amt).join() === "103.00" && m4.getAttribute("aria-expanded") === "false",
      "three lines draw no fold, and four draw three and the pill reading 1 more: " + JSON.stringify({ rows3, rows4, m4: !!m4 }));

    /* ---- 3: nothing owed, and all of it already sent */
    const none = await open({ list: [] }), nh = none.d.getElementById("payHead");
    ok(!none.d.getElementById("payNow") && !none.d.querySelector("#pHome .amb-pill:not([hidden])") && !nh.querySelector(".amb-lede, .payline") && t(nh) === "Nothing to pay now.",
      "with nothing to pay now there is no figure, no line and no Pay, and Home says so once: " + JSON.stringify({ head: t(nh) }));
    const kp = three.d.querySelector("#payHead .amb-lede");
    ok(!three.d.getElementById("payNow") && !!kp && kp.getAttribute("data-now") === "clear" && t(kp.querySelector(".amb-lede__figure")) === "0.00"
      && /Less sentWaiting for us to confirm303\.00/.test(t(three.d.getElementById("payHead"))),
      "and with all of it sent and waiting on him there is nothing to pay, so no Pay, the figure stays at 0.00, and what was sent is still said, waiting on him: " + JSON.stringify({ tile: t(kp), head: t(three.d.getElementById("payHead")).slice(-80) }));

    /* ---- 8: the one line of one thing due */
    const lineOf = async (p, claims) => { const o = await open({ list: [p], claims }), q = o.d.querySelector("#payHead p.payline"); return { t: t(q), neg: t(q && q.querySelector(".amb-neg")), cover: q ? q.querySelectorAll('[data-w="part.cover"]').length : 0, name: o.d.getElementById("payNow").getAttribute("aria-label") }; };
    const plain = await lineOf(part(0, { rm: 100 })), friend = await lineOf(part(0, { resale: true, cover: true }));
    const over = await lineOf(part(0, { since: kl(-3), due: kl(-1), gotOn: kl(-3) })), some = await lineOf(part(0), [{ id: "c-7p", at: new Date().toISOString(), amount: 40, method: "transfer", account: "maybank", state: "waiting", claim: "waiting" }]);
    ok(plain.t === "Cube, 1 unit, pay by " + day(kl(2)) + "." + keep && !plain.neg && !plain.cover
      && friend.t === "Cube, 1 unit on behalf of a friend, pay by " + day(kl(2)) + ". Part paid from your reward." + keep && friend.cover === 1
      && over.t === "Cube, 1 unit, overdue by 3 days." + keep && over.neg === "overdue by 3 days"
      && some.t === "Cube, 1 unit, pay by " + day(kl(2)) + ". 40.00 sent, waiting for us to confirm." + keep && some.name === "Pay 60.00",
      "one thing due is said whole in the line: its size by its mark's name and its day, a friend's said to be one, a reward's part said once, overdue counted and in the loss colour, and what was sent already: " + JSON.stringify({ plain, friend, over, some }));

    /* ---- 7: the V5 lock, past the lock day: only To pay now is live */
    const late = part(0, { date: kl(-8), since: kl(-6), due: kl(-5), late: true, rm: 45, whole: 45, goods: 45, rate: 45, qty: 1, got: 1, gotOn: kl(-6) });
    const lock = await open({ list: [late, part(1)] });
    const grey = ["hNeeds", "hComing", "hAgain"].map((id) => { const n = lock.d.getElementById(id); return !!n && n.classList.contains("lockd") && n.hasAttribute("inert"); }).join();
    const live = { headInert: !!lock.d.getElementById("payHead").closest("[inert]"), payInert: !lock.d.getElementById("payNow") || !!lock.d.getElementById("payNow").closest("[inert]"), grey,
      note: t(lock.d.getElementById("stageNote")), pill: (lock.d.getElementById("payNow") || { getAttribute: () => "" }).getAttribute("aria-label"), tile: t(lock.d.querySelector("#payHead .amb-lede__figure")) };
    const lp = lock.d.getElementById("payNow");
    if (lp) lp.click();
    const lockSheet = !lock.d.getElementById("paySheet").hidden;
    ok(!live.payInert && !live.headInert && live.grey === "true,true,true" && /^Your account is only for paying/.test(live.note) && live.pill === "Pay 146.00" && live.tile === "146.00" && lockSheet,
      "past the lock day the rest of Home is seen and greyed out of reach while To pay now stays live, the one Pay still opening the sheet: " + JSON.stringify({ live, lockSheet }));

    /* the rows that stand on Home where no Pay is drawn say which of them is overdue, in the loss colour, as the sheet's rows do */
    const sentLate = await open({ list: [late, part(1)], claims: [{ id: "c-7late", at: new Date().toISOString(), amount: 146, method: "transfer", account: "maybank", state: "waiting", claim: "waiting" }] });
    const lateRows = [...sentLate.d.querySelectorAll("#payHead .hinv li[data-inv]")].filter((r) => r.getAttribute("data-inv") !== "sent").map((r) => t(r.querySelector(".amb-row__sub .amb-neg")));
    ok(!sentLate.d.getElementById("payNow") && lateRows.length === 2 && /^Overdue by [0-9]+ days/.test(lateRows[0]) && lateRows[1] === "",
      "with no Pay drawn, the overdue row on Home is marked so and the other is not: " + JSON.stringify(lateRows));

    /* ---- the practice accounts hold a case of the fold, and a fixture without one is red by its line (a feature a customer sees lands with its case) */
    const TF = await import("../tools/testfix.mjs"), line = TF.FEATURES.map(([n]) => n).find((n) => /more than three lines/.test(n)), all = TF.buildAll(new Date());
    const short = TF.missing(Object.fromEntries(Object.entries(all).map(([s, f]) => [s, Object.assign({}, f, { orders: f.orders.filter((o) => o.status !== "ready") })])));
    ok(!!line && TF.missing(all).length === 0 && short.includes(line),
      "the practice accounts show the fold, their To pay now over more than three lines, and one without that case is red by its line: " + JSON.stringify({ line: line || null, missing: TF.missing(all), short }));
  } finally { for (const w of wins) { try { w.close(); } catch (e) { /* jsdom */ } } }
}
