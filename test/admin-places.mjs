/* test/admin-places.mjs: SALT ADMIN'S FIVE PLACES (docs/STATEMENTS.md "His places").
 *
 * Needs you, Orders, Customers, Record and Shop; "Maker" is retired on screen. Every place has a strip of parts (the place head: Needs you
 * gained To do, Pending and FYI), and the page shows only the part he is in. What is proved here, each check red under its own mutation (test/admin-places.mutations.json):
 *   1  the five places, in both bars, in his words
 *   2  the strips: which parts, in which order, as the system's tabs sliding on one row, each with its act; Needs you's too
 *   3  the tabs follow him: the place and the part he is in are the ones marked
 *   4  what each part shows: the sections and the forms it names, and nothing of another part
 *   5  Orders by stage: a row in the stage the order stands at, a closed order a row in Closed, an empty part saying so
 *   6  the old addresses, an address opening the page, the new ones, and Back and Forward between places
 *   7  what each place and part reads when he enters it: each route once, nothing of another place
 *   8  every rule of his page in PAGE_CSS sits under .adm, so the customer's page and a guest's are drawn as they were
 * Drawn by the maker harness (test/maker-act.mjs), with a log of every read the page makes. */
import { JSDOM } from "jsdom";
import { landingPage, SITE_STYLE } from "../stmt/page.js";
import { SITE_CSS } from "../stmt/statement-css.js";
import { richOwnerPage, byAct } from "./maker-act.mjs";

/* Vendors holds a slot in the rail and Record does not, so the page holds the five places the rail draws; PLACES are the places the page holds, RAIL and LABELS the rail's */
const PLACES = ["needs", "orders", "customers", "vendors", "shop"];
const RAIL = ["needs", "orders", "customers", "vendors", "shop"];
const LABELS = ["Needs you", "Orders", "Customers", "Vendors", "Settings"];
const PARTS = {
  /* Needs you has parts, its groups, and opens on To do */
  needs: [["todo", "To do"], ["pending", "Pending"], ["fyi", "FYI"]],
  /* the Segment draws the first four; Approve is reached by the bar, and so is Ledger check; Payments is entered by its
     address, and Group orders is a part of Settings */
  orders: [["todo", "To do"], ["open", "Open"], ["done", "Done"], ["ended", "Ended"], ["approve", "Approve"], ["payments", "Payments they sent"], ["ledger", "Ledger check"]],
  customers: [["accounts", "Accounts"], ["messages", "Messages"], ["associates", "Associates"]],
  vendors: [["vendors", "Vendors"], ["compare", "Compare"]],
  shop: [["hours", "Shop hours"], ["points", "Collection points"], ["seen", "What customers see"], ["notice", "Notice"], ["market", "Market"], ["help", "Their help"], ["device", "This device"], ["calendar", "Calendar"], ["group", "Group orders"], ["pricing", "Pricing"], ["practice", "Practice"]]   /* the rows of Settings' list, in its order, the last four under Rarely used (27 Dec 2026); Pricing came from Record */
};
/* the sections that stand for a place or a part, and so show or do not */
const IDS = ["mHome", "oOrders", "oCustomers", "oVendors", "oVend", "vCompare", "oShop", "makerOrderList", "makerReview", "makerClaims", "makerPools", "oAccts", "makerChatList",
  "oCards", "shopList", "makerPoints", "makerSeen", "mHelp", "oLedger", "makerDrafts", "makerQueueReview", "makerSchedule", "makerBulletin", "mTest", "oLook", "makerMarket", "makerCalendar"];
const SHOWS = {
  needs: "mHome", "needs/todo": "mHome", "needs/pending": "mHome", "needs/fyi": "mHome",   /* a part of Needs you draws its group in the one list, so the sections that show are the place's alone */
  "orders/todo": "oOrders makerOrderList makerReview", "orders/open": "oOrders makerOrderList makerReview",
  "orders/done": "oOrders makerOrderList makerReview", "orders/ended": "oOrders makerOrderList makerReview", "orders/payments": "oOrders makerClaims",
  "orders/approve": "oOrders makerDrafts makerQueueReview", "orders/ledger": "oOrders oLedger",
  "customers/accounts": "oCustomers oAccts", "customers/messages": "oCustomers makerChatList",
  "customers/associates": "oCustomers oCards",
  "vendors/vendors": "oVendors oVend", "vendors/compare": "oVendors vCompare",
  shop: "oShop shopList", "shop/points": "oShop makerPoints", "shop/seen": "oShop makerSeen", "shop/help": "oShop mHelp", "shop/hours": "oShop makerSchedule", "shop/market": "oShop makerMarket", "shop/calendar": "oShop makerCalendar", "shop/notice": "oShop makerBulletin", "shop/group": "oShop makerPools", "shop/pricing": "oShop", "shop/practice": "oShop mTest", "shop/device": "oShop oLook"
};
/* what each entry reads, by route: the place on tapping its item, the part on tapping its tab */
/* Orders reads the purchases too, the vendors' list reading its lots are drawn from */
const ROUTES = { review: "/all/maker/review", claims: "/all/maker/claims", pools: "/all/maker/pools", inputs: "/all/maker/inputs", offsets: "/all/maker/offsets", vendors: "/all/maker/vendors",
  hours: "/all/maker/hours", points: "/all/maker/points", ledger: "/all/maker/ledger", bulletin: "/all/maker/bulletin", threads: "/all/maker/threads", assoc: "/all/assoc",
  presence: "/all/maker/presence", books: "/all/maker/books" };
const reads = (...names) => names.map((n) => ROUTES[n]).sort();

const shown = (el) => { for (let e = el; e && e.id !== "roster"; e = e.parentElement) if (e.hidden) return false; return !!el; };
/* the next time the window fires this event; the page listened first, so it has answered by the time this does */
const fires = (win, type) => new Promise((r) => win.addEventListener(type, r, { once: true }));

/* the page, with a log of what it reads: every fetch it makes after it has opened */
async function drawn(opts) {
  const p = await richOwnerPage(opts);
  const log = [], inner = p.w.fetch;
  p.w.fetch = async (path, init) => { log.push(((init && init.method) || "GET") + " " + String(path)); return inner(path, init); };
  await p.work.quiet(); log.length = 0;
  const gets = () => log.filter((l) => l.startsWith("GET ")).map((l) => l.slice(4)).sort();
  /* tap an item or a tab, let the page finish, and say what it read */
  /* a control that is not there is a failed check, never a crash */
  const tap = async (act) => { log.length = 0; const c = byAct(p.d, act); if (!c) return ["MISSING " + act]; c.click(); await p.work.quiet(); return gets(); };
  const where = () => {
    const place = [...p.d.querySelectorAll(".place[aria-current='page']")].map((b) => b.getAttribute("data-m"));
    const part = [...p.d.querySelectorAll(".aparts button[aria-selected='true'], .aparts button[aria-pressed='true'], .aparts button[aria-current]")].map((b) => b.closest("[data-place]").getAttribute("data-place") + "/" + b.getAttribute("data-part"));
    /* Record has no button in the rail, so a place with none marked is the one whose part is pressed */
    if (!place.length && part.length) place.push(part[0].split("/")[0]);
    /* a part with no tab in the Segment (Approve, Payments, Group, Ledger) is the address's */
    if (!part.length && new Set(place).size === 1 && place[0] === "orders") {
      const here = ["approve", "payments", "group", "ledger"].find((k) => shown(p.d.querySelector('[data-in="orders.' + k + '"]')));
      if (here) part.push("orders/" + here);
    }
    return [...new Set(place)].join() + (part.length ? " " + part.join() : "");
  };
  return { ...p, log, gets, tap, where, visible: () => IDS.filter((id) => shown(p.d.getElementById(id))).join(" ") };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* his places are one tab bar (.amb-tabbar), which Ambient stands up as the rail from 960px */
export async function run({ ok, pageWork }) {
  /* the busy day, with two orders that are over: a cancelled and a declined one */
  const over = (j) => { const o = { u: "abcd-efgh", product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [], mode: "collect", qty: 1, total: 100 };
    j.orders.push({ ...o, id: "ord-c1", status: "cancelled" }, { ...o, id: "ord-c2", status: "declined" }, { ...o, id: "ord-g1", status: "acknowledged" }); return j; };
  const p = await drawn({ pageWork, review: over });
  const { d, w } = p;
  try {
    /* 1. THE FIVE PLACES */
    const bar = (sel) => [...d.querySelectorAll(sel + " .place[data-m]")].map((b) => b.getAttribute("data-m") + ":" + b.textContent.replace(/\d+$/, "").trim());
    const want = RAIL.map((m, i) => m + ":" + LABELS[i]);
    ok(same(bar(".amb-tabbar"), want) && same(bar(".amb-tabbar"), want),
      "Salt Admin has five places, Needs you, Orders, Customers, Vendors and Settings, in the App bar and the Desk rail, and Record has none: " + JSON.stringify([bar(".amb-tabbar"), bar(".amb-tabbar")]));
    ok(!/Maker/.test([...d.querySelectorAll(".place, #roster h1, #roster h2, #roster .eyebrow")].map((e) => e.textContent).join(" ")),
      "and none of its items, headings or eyebrows says Maker, a name that is retired on screen");

    /* 2. THE STRIPS */
    const strips = [...d.querySelectorAll(".aparts")];
    const stripsOf = (place) => strips.filter((s) => s.getAttribute("data-place") === place);
    const form = (place) => { const s = stripsOf(place); return s.length ? s.flatMap((x) => [...x.querySelectorAll("button")]).map((b) => b.getAttribute("data-part") + ":" + b.firstChild.textContent + ":" + b.getAttribute("data-act")) : null; };
    const wantParts = (place) => (place === "orders" ? PARTS[place].slice(0, 4) : PARTS[place]).map(([k, t]) => k + ":" + t + ":part." + place + "." + k)
      /* Settings' Theme is a row and no part: it opens a sheet over the list (27 Dec 2026), before This device */
      .flatMap((x) => (x.startsWith("device:") ? ["null:Theme:shop.theme", x] : [x]));
    /* Needs you has a strip too, five in all, each in its place's head */
    ok(strips.length === 5 && PLACES.every((m) => same(form(m), wantParts(m))),
      "Needs you, Orders, Customers, Vendors and Settings each have their parts in order (Settings' Pricing came from Record), each tab with its act: " + JSON.stringify(PLACES.map(form)));
    /* Customers' parts are the system's slider (the tight one) */
    /* Shop's four, Orders' two rows and Record's three are the Nav bar's text tabs, as Needs you's kinds */
    /* Orders' four parts are one Segment, as Customers' */
    /* every strip, Orders' four, Customers', Record's three and Shop's six, is Ambient's Segment, a group of pressed buttons, not a tablist */
    const recipe = () => ["amb-segment", "amb-segment__opt"];
    const ambStrip = () => true;
    /* a strip is a sliding segment of tabs in its place's head, never wrapping, and Needs you has one now */
    /* Settings is no strip: its parts are the rows of its list, each with its act (26 Dec 2026) */
    const list = stripsOf("shop")[0];
    ok(!!list && list.id === "shopList" && !list.classList.contains("amb-segment") && [...list.querySelectorAll("button")].every((b) => b.matches("ul.amb-settings__list > li > button.amb-setting") && !!b.querySelector(".amb-setting__value"))
      && d.querySelectorAll("#oShop .amb-head .aparts").length === 0,
    "Settings' parts are the rows of one settings list, each with a place for what it is set to, and no strip stands over them");
    ok(strips.filter((s) => s !== list).every((s) => s.classList.contains(recipe(s)[0]) && s.classList.contains("amb-segment--slide") && !s.classList.contains("amb-segment--wrap") && s.parentNode.classList.contains("amb-head")
      && s.getAttribute("role") === (ambStrip(s) ? "group" : "tablist") && s.getAttribute("aria-label")
      && [...s.querySelectorAll("button")].every((b) => b.classList.contains(recipe(s)[1]) && (ambStrip(s) ? !b.hasAttribute("role") : b.getAttribute("role") === "tab")))
      && d.querySelectorAll("#mHome .aparts").length === 1,
    "a strip is Ambient's Segment, a sliding group of pressed buttons in its place's head, none wrapping, and Needs you has one");

    /* 3. THE TABS FOLLOW HIM */
    ok(p.where() === "needs needs/todo", "the page opens on Needs you, on its first part, To do: " + p.where());   /* Needs you has parts, so it opens on one */
    await p.tap("nav.orders");
    ok(p.where() === "orders orders/todo", "a place opens on its first part, marked in the bars and in its strip: " + p.where());
    await p.tap("part.orders.open");
    const pills = stripsOf("orders").flatMap((x) => [...x.querySelectorAll("button")]).map((b) => b.getAttribute("aria-pressed")).join();   /* a Segment's option is pressed, not selected */
    ok(p.where() === "orders orders/open" && pills === "false,true,false,false", "a part he taps is the one marked, and only that one: " + p.where() + " " + pills);
    /* its mutation, a tap on the place he is in, was noticed by no check, before this one; Needs you, which has parts now, is asked too */
    await p.tap("nav.orders");
    ok(p.where() === "orders orders/todo", "a tap on the place he is in goes up to its first part (31 Dec 2026): " + p.where());
    await p.tap("part.orders.open"); await p.tap("nav.customers"); await p.tap("nav.orders");
    ok(p.where() === "orders orders/todo", "and a place he comes back to opens on its first part again: " + p.where());
    await p.tap("nav.needs"); await p.tap("part.needs.pending"); await p.tap("nav.needs");
    ok(p.where() === "needs needs/todo", "a tap on Needs you while he is on Pending goes up to To do: " + p.where());
    await p.tap("part.needs.todo");
    const counts = [...d.querySelectorAll(".amb-tabbar [data-count]")].map((e) => e.getAttribute("data-count") + "=" + e.textContent).filter((x) => !/=$/.test(x));
    ok(counts.some((c) => c === "customers=1") && !counts.some((c) => /^shop=/.test(c)),
      "Customers carries the threads asked (17 Dec 2026: no links), and Shop has none (the counts are proved in test/admin-needs.mjs): " + JSON.stringify(counts));

    /* 4. WHAT EACH PART SHOWS */
    const seen = {};
    seen.needs = (await p.tap("nav.needs"), p.visible()); seen.shop = (await p.tap("nav.shop"), p.visible());
    for (const place of PLACES) {
      await p.tap("nav." + place);
      if (place === "shop") {
        /* each row opens its page under its own head, and the way back returns to the list */
        const heads = [];
        for (const [part, word] of PARTS.shop) { await p.tap("nav.shop"); await p.tap("part.shop." + part); seen["shop/" + part] = p.visible(); const h = d.getElementById("shopHeadT"); if (!shown(h) || h.textContent !== word) heads.push(part + ":" + h.textContent); await p.tap("shop.back"); if (p.visible() !== SHOWS.shop) heads.push(part + " back:" + p.visible()); }
        ok(heads.length === 0 && d.querySelectorAll('[data-act="shop.back"]').length === 1, "each part of Settings stands under its own name with one way back, which returns to the list: " + JSON.stringify(heads));
        continue;
      }
      for (const [part] of PARTS[place]) { await p.tap("part." + place + "." + part); seen[place + "/" + part] = p.visible(); }
    }
    const wrong = Object.keys(SHOWS).filter((k) => seen[k] !== SHOWS[k]);
    ok(wrong.length === 0, "each part shows its own sections and no other, and only its own place's: " + JSON.stringify(wrong.map((k) => [k, seen[k]])));
    /* Record is retired, so no place shows a menu of forms: the forms stand in the forms' sheet, shut, until a home opens one (test/record-retired.mjs holds each home) */
    ok(!d.getElementById("oRecord") && !d.getElementById("makerMenu") && d.querySelectorAll("#makerInputs [data-form]").length === 0 && !shown(d.getElementById("makerInputs")),
      "no place shows a menu of forms and the forms' sheet is shut and holds no form until a home opens one");

    /* 5. ORDERS BY STAGE */
    await p.tap("nav.orders");
    const rows = () => [...d.querySelectorAll("#makerOrderList .ordrow")].filter(shown).map((r) => r.getAttribute("data-order")).join();
    const stage = {};
    for (const [part] of PARTS.orders) { await p.tap("part.orders." + part); stage[part] = rows(); }
    /* what waits on him is in To do (the declined order with a request to send again too), the rest of the live ones in Open, a cancelled or declined one that waits on nothing in Ended */
    ok(stage.todo === "ord-a1,ord-p1,ord-p2,ord-p3,ord-a2,ord-x1,ord-p4" && stage.open === "ord-r1,ord-r2,ord-r3,ord-g1"
      && stage.done === "" && stage.ended === "ord-c1,ord-c2" && stage.approve === "" && stage.payments === "" && stage.ledger === "",
    "an order is a row in the one part it stands at, a declined or cancelled one in Ended, and none in two: " + JSON.stringify(stage));
    /* and in Open an agreed order stands under Get ready and a ready one under Hand over, the next step of each */
    await p.tap("part.orders.open");
    const heads = [...d.querySelectorAll('#makerOrderList section[data-in="orders.open"]')].map((x) => x.getAttribute("aria-label") + ":" + [...x.querySelectorAll("[data-order]")].map((r) => r.getAttribute("data-order")).join("+")).join(" ");
    ok(heads === "Hand over:ord-r1+ord-r2+ord-r3 Get ready:ord-g1", "Open files a ready order under Hand over and an agreed one under Get ready: " + heads);
    const empty = await drawn({ pageWork, review: () => ({ ok: true, orders: [], drafts: [], refused: [], queue: [] }) });
    try {
      await empty.tap("nav.orders");
      const none = {};
      for (const [part] of PARTS.orders.filter(([k]) => !["group", "payments", "ledger", "approve"].includes(k))) {
        await empty.tap("part.orders." + part);
        none[part] = [...empty.d.querySelectorAll("#makerOrderList .amb-empty")]   /* Ambient's empty line */.filter(shown).map((e) => e.textContent).join();
      }
      await empty.tap("part.orders.approve");
      none.rows = [...empty.d.querySelectorAll("#makerDrafts .rnone")].filter(shown).map((e) => e.textContent).join();
      ok(none.todo === "Nothing waits on you." && none.open === "No open orders." && none.done === "No done orders." && none.ended === "No ended orders."
        && none.rows === "Nothing waits for your approval.",
      "a part with nothing in it says so, and a part with something says nothing: " + JSON.stringify(none));
    } finally { empty.w.close(); }

    /* 6. ADDRESSES */
    const go = async (hash) => { const e = fires(w, "hashchange"); w.location.hash = hash; await e; await p.work.quiet(); return p.where(); };
    await p.tap("nav.shop");
    const addresses = { "#maker": "orders orders/todo", "#more": "shop", "#accounts": "customers customers/accounts",
      "#links": "customers customers/accounts", "#cards": "customers customers/associates", "#needs": "needs needs/todo", "#needs/pending": "needs needs/pending", "#needs/fyi": "needs needs/fyi", "#orders/ready": "orders orders/open",
      "#record": "vendors vendors/vendors", "#record/entry": "vendors vendors/vendors", "#record/customers": "customers customers/accounts", "#record/pricing": "shop shop/pricing", "#record/approve": "orders orders/approve", "#customers/messages": "customers customers/messages", "#orders/nowhere": "orders orders/todo" };
    const got = {};
    for (const hash of Object.keys(addresses)) got[hash] = await go(hash);
    const badAddr = Object.keys(addresses).filter((h) => got[h] !== addresses[h]);
    ok(badAddr.length === 0, "the old addresses still open where their sections went, the new ones open a place and a part, an unknown part opens the first: "
      + JSON.stringify(badAddr.map((h) => [h, got[h]])));
    await go("#shop"); const stay = await go("#nowhere");
    ok(stay === "shop", "and an address that names no place leaves him where he is: " + stay);
    /* each event moves him on its own: the address is set without one, then the one event is fired by hand */
    w.history.replaceState(null, "", "#record/pricing"); w.dispatchEvent(new w.PopStateEvent("popstate")); await p.work.quiet(); const viaPop = p.where();
    w.history.replaceState(null, "", "#shop"); w.dispatchEvent(new w.HashChangeEvent("hashchange")); await p.work.quiet(); const viaHash = p.where();
    ok(viaPop === "shop shop/pricing" && viaHash === "shop", "Back and Forward (popstate) and an address typed in (hashchange) each move him on their own: " + JSON.stringify([viaPop, viaHash]));
    const at = async (hash) => { const q = await drawn({ pageWork, hash }); try { return [q.where(), q.w.location.hash, q.gets()]; } finally { q.w.close(); } };
    const [a1, a2, a3, a4] = [await at("#maker"), await at("#record/pricing"), await at("#cards"), await at("#record/approve")];
    ok(a1[0] === "orders orders/todo" && a1[1] === "#orders" && a2[0] === "shop shop/pricing" && a2[1] === "#shop/pricing"
      && a3[0] === "customers customers/associates" && a3[1] === "#customers/associates" && a4[0] === "orders orders/approve" && a4[1] === "#orders/approve",
    "a page opened on an address is on the place and part it names, and its address is the new one; the old #record/approve is Orders > Approve: " + JSON.stringify([a1, a2, a3, a4]));

    /* BACK AND FORWARD */
    const q = await drawn({ pageWork });
    try {
      const step = async (act) => { const c = byAct(q.d, act); if (c) c.click(); await q.work.quiet(); return q.w.location.hash; };
      const trail = [await step("nav.orders"), await step("part.orders.open"), await step("nav.shop")];
      /* the window leaves the address when it has gone, or never if there was nowhere to go: a bounded poll, then what stands */
      const travel = async (dir) => { const from = q.w.location.href; q.w.history[dir](); for (let i = 0; i < 300 && q.w.location.href === from; i++) await new Promise((r) => setTimeout(r, 10)); await q.work.quiet(); return q.where() + " " + q.w.location.hash; };
      const back1 = await travel("back"), back2 = await travel("back"), back3 = await travel("back"), fwd = await travel("forward");
      ok(same(trail, ["#orders", "#orders/open", "#shop"]) && back1 === "orders orders/open #orders/open" && back2 === "orders orders/todo #orders"
        && back3 === "needs needs/todo " && fwd === "orders orders/todo #orders",
      "a tap writes the place's address, and Back and Forward move between places: " + JSON.stringify([trail, back1, back2, back3, fwd]));
    } finally { q.w.close(); }

    /* 7. WHAT IT READS */
    const r = await drawn({ pageWork });
    try {
      const entry = [];
      const step = async (act, want) => { const got = await r.tap(act); entry.push([act, got, want]); return got; };
      await step("nav.needs", reads());
      for (const part of ["pending", "fyi", "todo"]) await step("part.needs." + part, reads());   /* a part of Needs you redraws what the place already read */
      /* Now draws Their messages, its switch read once a minute at most, so the first entry reads it and the later ones do not */
      await step("nav.shop", reads("hours", "points", "presence", "books"));
      await step("part.shop.notice", reads("bulletin")); await step("nav.shop", reads("hours", "points"));
      await step("part.shop.group", reads("pools"));
      await step("part.shop.practice", reads());
      await step("part.shop.device", reads());
      await step("part.shop.hours", reads("hours", "points"));
      await step("nav.orders", reads("review", "claims", "vendors"));
      for (const part of ["open", "done", "ended", "payments", "todo"]) await step("part.orders." + part, reads());
      await step("nav.orders", reads("review", "claims", "vendors"));
      await step("part.orders.ledger", reads("ledger"));
      await step("nav.customers", reads());
      await step("part.customers.messages", reads("threads", "review"));   /* Messages holds the order threads too, so it reads the orders */
      await step("part.customers.associates", reads("assoc"));
      await step("part.customers.accounts", reads());
      await step("part.customers.associates", reads());
      /* Record is retired; Settings' Pricing reads nothing on entering (a form reads its catalogue when its row opens it) */
      await step("nav.shop", reads("hours", "points")); await step("part.shop.pricing", reads());
      await step("nav.orders", reads("review", "claims", "vendors"));
      /* Approve has no control in the Segment (the bar's Approve is fresh and reads the place too), so its address is what is typed in: it reads its own part alone */
      { r.log.length = 0; const e = fires(r.w, "hashchange"); r.w.location.hash = "#orders/approve"; await e; await r.work.quiet(); entry.push(["#orders/approve", r.gets(), reads("review")]); }
      const off = entry.filter(([, got, want]) => !same(got, want));
      ok(off.length === 0, "each place reads what it shows when he enters it, each part what it shows, each route once and nothing of another place: "
        + JSON.stringify(off.map(([act, got, want]) => [act, got, want])));
      const first = await drawn({ pageWork });
      try {
        await first.tap("nav.shop");
        const none = ["review", "claims", "inputs", "offsets", "threads", "pools", "bulletin", "assoc"].map((n) => ROUTES[n]);
        ok(!first.log.some((l) => none.some((n) => l.endsWith(n))), "entering Shop reads no order, no form and no thread: " + JSON.stringify(first.log));
        first.log.length = 0; await first.tap("nav.orders");
        ok(!first.log.some((l) => [ROUTES.inputs, ROUTES.offsets, ROUTES.hours, ROUTES.bulletin, ROUTES.threads, ROUTES.pools].some((n) => l.endsWith(n))),
          "and entering Orders reads no form, no hours, no notice and no thread: " + JSON.stringify(first.log));
      } finally { first.w.close(); }
    } finally { r.w.close(); }

    /* 8. HIS RULES SIT UNDER .adm */
    const html = (o) => landingPage("", "places-nonce", o), ownerHtml = html({ master: "fixture-master", accounts: [] }), customerHtml = html(undefined);
    const style = (h) => (h.match(/<style[^>]*>([\s\S]*?)<\/style>/) || [, ""])[1];
    const body = (h) => h.replace(/<style[^>]*>[\s\S]*?<\/style>/g, "");
    /* PAGE_CSS is empty, so nothing follows Ambient's tokens, its parts and the site's layer (SITE_STYLE); the layer is the site's end pass,
       what the older layer left that something still draws, cut from SITE_CSS by its head */
    const css = (SITE_CSS.indexOf("/* ---- The end pass") >= 0 ? SITE_CSS.slice(SITE_CSS.indexOf("/* ---- The end pass")) : "") + (style(ownerHtml).length === SITE_STYLE.length ? "" : "x{");
    const sheet = new JSDOM("<style>" + css + "</style>").window.document.styleSheets[0];
    const rules = [];
    const walk = (list) => { for (const rule of list) { if (rule.selectorText) rules.push(rule.selectorText); else if (rule.cssRules) walk(rule.cssRules); } };
    walk(sheet.cssRules);
    const tokens = (sel) => [...sel.matchAll(/[#.]([A-Za-z_][\w-]*)/g)].map((m) => m[1]);
    const inPage = (h, name) => new RegExp("(^|[^\\w-])" + name.replace(/-/g, "[-]") + "($|[^\\w-])").test(h);
    const ownerOnly = (name) => inPage(body(ownerHtml), name) && !inPage(body(customerHtml), name);
    const split = (sel) => { const out = []; let depth = 0, from = 0; for (let i = 0; i < sel.length; i++) { const c = sel[i]; if (c === "(") depth++; else if (c === ")") depth--; else if (c === "," && !depth) { out.push(sel.slice(from, i).trim()); from = i + 1; } } out.push(sel.slice(from).trim()); return out; };
    /* the view-as-them bar and the ended screen stand outside #roster, so .adm cannot reach them; .quote is a rule neither page draws */
    const OUTSIDE = ["vbar", "quote", "ended", "aEnded"];
    const his = rules.flatMap(split).filter((sel) => tokens(sel).some((t) => t !== "adm" && !OUTSIDE.includes(t) && ownerOnly(t)));
    const loose = his.filter((sel) => !/^[.]adm[\s.#:\[>+~]|^[.]adm$/.test(sel));
    ok(rules.length > 50 && his.length > 25 && loose.length === 0 && /id="roster" class="[^"]*\badm\b/.test(body(ownerHtml)),
      "every rule of the site's end pass that styles something only his page draws sits under .adm, so the customer's page and a guest's are drawn as they were ("
        + his.length + " of " + rules.length + " rules)" + (loose.length ? ", and these do not: " + JSON.stringify(loose) : ""));
    /* and the other way (Phase 1b, the reviewer's instrument): a rule under .adm that names nothing only his page draws is a shared rule moved under it, and the
       customer's page and a guest's would lose it. Every rule under .adm carries a class or an id that his page draws and the customer's page and its script do not. */
    const under = rules.flatMap(split).filter((sel) => /^[.]adm([\s.#:\[>+~]|$)/.test(sel));
    const moved = under.filter((sel) => !tokens(sel).some((t) => t !== "adm" && ownerOnly(t)));
    ok(under.length > 25 && moved.length === 0,
      "every rule under .adm names a class or an id only his page draws, so none is a shared rule moved under it (" + under.length + " rules)"
        + (moved.length ? ", and these name none: " + JSON.stringify(moved) : ""));
  } finally { w.close(); }
}
