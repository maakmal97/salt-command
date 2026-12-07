/* Measure the forms' sheet in a real browser (rewritten 06 Dec 2026, Vendors part 8: Record is retired, so its forms are one sheet, opened from each form's home).
 * At 390 (a phone, touch), 1180, 1440 and 1920 each form is opened from its own home, as a person opens it, and the sheet is read: it stands inside the screen, the page does not scroll sideways, the sheet's own
 * body does not either, and every control in it is a 44px target both ways (its own box, or its label's, or a hit test 22px each way from its centre landing on it). Each is proved red under a rule that breaks it.
 *
 * Run: node tools/maker-forms-geometry.mjs   (no build needed: the page is served from stmt/page.js)
 * Playwright is loaded from SALT_PW or the local Salt DS tool environment; from a worktree, set SALT_PW to the `.ds-sync/node_modules` folder of the salt-ds checkout (Claude/Code/salt-ds under the home folder).
 * Slow: it opens fifteen forms at four widths and measures eight homes' rows. A run of 06 Dec 2026 (review round 1 of Part 8) is told in the version's notes.
 * Not measured here: Log a purchase for a vendor just sent (vend.log-new), a row drawn only after New vendor's Add ID is sent, which needs the vault unlocked; it is an Ambient action row (amb-action), as the rows measured here are. */
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { landingPage } from "../stmt/page.js";
import { contentKey, wrapKey } from "./stmt-crypto.mjs";
import { ORDERS_LIST, vendorAnswer } from "../test/vendor-fixtures.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PW_ROOT = process.env.SALT_PW || resolve(REPO, "..", "salt-ds", ".ds-sync", "node_modules");
const { chromium } = createRequire(join(PW_ROOT, "x.js"))("playwright");
const adminOpen = { ok: true, byMaster: true, session: "", wrapMaster: await wrapKey("fixture-master", await contentKey("4".repeat(64), "maker-forms-geometry")) };
const ISO = "2026-10-10T08:00:00.000Z";
const catalog = {
  products: [{ product: "salt", saleReady: true, purchaseReady: true, tiered: true, drift: true, driftPresets: [{ name: "Gentle", value: 0.25 }] }, { product: "oil", saleReady: true, purchaseReady: true, tiered: false, drift: false }],
  parties: ["CX1-ZED", "CX2-ZED", "SX1-ZED", "CA1-ZED"], associates: [{ code: "CA1-ZED", resaleReady: true }], tierNames: ["Ambassador", "Titanium", "Platinum", "Gold", "Silver"],
  tierCustomers: ["CX1-ZED"], tierCards: [], driftCustomers: ["CX1-ZED"], driftCards: [{ code: "CX1-ZED", product: "salt", held: true, value: 0.5, current: 0.1 }],
  loans: [{ rid: "loan-1", party: "CX1-ZED", remaining: 5, form: "cash" }], rewards: [{ code: "CA1-ZED", held: 2, free: 2, associate: true, departed: false, action: "Redeem" }],
  rows: [{ rid: "s901", party: "CX1-ZED", product: "salt", date: "2026-09-01", qty: 2, total: 200, direction: "SELL", cash: 0, movedUnits: 0, delivery: 0, handover: "collected" }],
  revivable: [{ rid: "s902", party: "CX1-ZED", product: "salt", date: "2026-09-02", qty: 1, total: 100, paid: 0, movedUnits: 0, cancelledOn: "2026-09-03" }],
  correctionFields: [{ field: "qty", kind: "number", required: true }, { field: "unpriced", kind: "boolean", required: true }, { field: "stream", kind: "stream", required: false }],
  appointmentCustomers: ["CX1-ZED"], appointmentKinds: [{ kind: "reseller", stream: "R2" }, { kind: "referral", stream: "R3" }],
  tips: [{ id: "dup:CX1-ZED:2026-09-16", title: "A tip", hush: null }], placed: { "CX1-ZED": [3.1, 101.7, "Pudu"] },
  houseBoards: { salt: { sizes: [0.5, 1, 2.5, 5, 10, 12.5], hidden: [2.5] }, oil: { sizes: [1, 5], hidden: [] } }
};
const stock = { ok: true, today: "2026-12-05", books: { salt: { shelf: 40, commit: 4, free: 36, transit: 0, coverDays: null, light: "green" }, oil: { shelf: 6, commit: 2, free: 4, transit: 10, coverDays: 9, light: "amber" } }, by: {} };
/* a sale cancelled with nothing paid or handed over, under Ended, whose card has Reopen the order (the catalog's revivable row s902) */
const ended = { rid: "s902", party: "CX1-ZED", product: "salt", date: "2026-09-02", key: "CX1-ZED|2026-09-02|100|s902", qty: 1, total: 100, delivery: 0, paid: 0, owed: 0, handed: 0, left: 0, waiting: 0, stage: "ended", cancelled: true };
const accounts = [{ username: "abcd-efgh", code: "CX1-ZED", account: true, t: { owed: 100, toGet: 0, refund: 0, pend: 0 }, flag: "owes", seen: { opens: 1, last: ISO, how: "link" }, sent: ISO, issued: "2026-10-01" }];
const hours = { ok: true, config: { schedule: { days: [null, { open: "09:00", close: "17:00" }, { open: "09:00", close: "17:00" }, null, null, null, null] }, manual: null }, status: { open: true, source: "schedule" } };
const html = landingPage("", "maker-forms-geometry", { master: "fixture-master", accounts: accounts.map((a) => ({ code: a.code, username: a.username })) });
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(html); return; }
  const value = path === "/open" ? adminOpen : path === "/all/maker/inputs" ? { ok: true, products: ["salt", "oil"], catalog } : path === "/all/maker/stock" ? stock
    : path === "/all/sheet" ? { ok: true, accounts } : path === "/all/maker/review" ? { ok: true, orders: [], drafts: [], refused: [], rows: [ended] }
    : path === "/all/maker/vendors" ? { ok: true, reading: ORDERS_LIST } : path.startsWith("/all/maker/vendor-of/") ? vendorAnswer(path) : path === "/all/maker/hours" ? hours : path === "/all/maker/offsets" ? { ok: true, offers: [] }
      : { ok: true, accounts: [], orders: [], drafts: [], refs: [], tiers: [] };
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(value));
});
await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
const { port } = server.address();
const browser = await chromium.launch(process.env.SALT_BROWSER ? { executablePath: process.env.SALT_BROWSER } : {});
let failures = 0;
const report = (condition, label, detail = "") => { console.log(`  ${condition ? "PASS" : "FAIL"} ${label}${detail ? ` | ${detail}` : ""}`); if (!condition) failures++; };

/* a tap on a control by its act, as a script taps it (the control is scrolled to); false when there is none to tap */
const tap = (page, act, key) => page.evaluate(([act, key]) => {
  const holds = (n) => { for (let e = n; e && e !== document.body; e = e.parentElement) if (e.getAttribute("data-key") === key || e.getAttribute("data-acct") === key) return true; return false; };
  const c = [...document.querySelectorAll('[data-act="' + act + '"]')].find((n) => key === undefined || holds(n));
  if (!c) return false;
  c.scrollIntoView({ block: "center", behavior: "instant" }); c.click(); return true;
}, [act, key]);
const settle = (page) => page.waitForTimeout(350);
const close = async (page) => { await tap(page, "record.form-back"); await settle(page); };
const closeAny = async (page) => { if (await page.evaluate(() => { const d = document.getElementById("mfSheet"); return !!d && !d.hidden; })) await close(page); };
/* the forms and the way to each from its home */
const HOMES = [
  ["new-customer", async (p) => { await tap(p, "nav.customers"); await tap(p, "acct.new"); }],
  ["stock-count", async (p) => { await tap(p, "nav.needs"); await settle(p); await tap(p, "need.count"); }],
  ["printed-sizes", async (p) => { await tap(p, "nav.shop"); await tap(p, "part.shop.pricing"); await tap(p, "shop.sizes"); }],
  ["desk-reminders", async (p) => { await tap(p, "nav.shop"); await tap(p, "part.shop.pricing"); await tap(p, "shop.reminders"); }],
  ["gift", async (p) => { await account(p); await tap(p, "acct.gift", "CX1-ZED"); }],
  ["rewards", async (p) => { await account(p); await tap(p, "acct.rewards", "CX1-ZED"); }],
  ["offsets", async (p) => { await account(p); await tap(p, "acct.offsets", "CX1-ZED"); }],
  ["make-an-associate", async (p) => { await account(p); await tap(p, "acct.associate", "CX1-ZED"); }],
  ["loan", async (p) => { await account(p); await tap(p, "acct.loan", "CX1-ZED"); }],
  ["repayment", async (p) => { await account(p); await tap(p, "acct.repay", "loan-1"); }],
  ["change-a-name-or-place", async (p) => { await account(p); await tap(p, "acct.rename", "CX1-ZED"); }],
  ["place-on-the-map", async (p) => { await account(p); await tap(p, "acct.place", "CX1-ZED"); }],
  ["sale-or-purchase", async (p) => { await p.evaluate(() => { location.hash = "#needs"; }); await p.evaluate(() => { location.hash = "#row/s901"; }); }],
  ["correct-a-row", async (p) => { await p.evaluate(() => { location.hash = "#needs"; }); await p.evaluate(() => { location.hash = "#row/s901"; }); await settle(p); await tap(p, "record.trade.other"); }],
  ["reopen-a-cancelled-order", async (p) => { await tap(p, "nav.orders"); await tap(p, "part.orders.ended"); await settle(p); await tap(p, "order.open", "row:s902"); await settle(p); await tap(p, "order.reopen", "s902"); }]
];
async function account(page) {
  await tap(page, "nav.customers"); await tap(page, "part.customers.accounts"); await settle(page);
  if (!(await page.evaluate(() => !!document.querySelector('#aopen [data-acct="abcd-efgh"]')))) { await tap(page, "acct.open", "a:abcd-efgh"); await settle(page); await settle(page); }
}
/* THE HOMES' OWN ROWS (06 Dec 2026, Vendors part 8): the row on each page that opens a form is a 44px target, and the page stands inside the screen */
const ROWS = [
  ["Customers' head", async (p) => { await tap(p, "nav.customers"); await tap(p, "part.customers.accounts"); }, ["acct.new"]],
  ["Vendors' head", async (p) => { await tap(p, "nav.vendors"); }, ["vend.new"]],
  ["Needs you, Stock by book", async (p) => { await tap(p, "nav.needs"); await settle(p); }, ["need.count"]],
  ["Settings, Pricing", async (p) => { await tap(p, "nav.shop"); await tap(p, "part.shop.pricing"); }, ["shop.sizes", "shop.reminders"]],
  /* 07 Dec 2026 (Vendors part 9): and the account card's new rows, Their orders, Order for them (both in Orders), Add a note (in Notes) and Also a vendor (under Both sides, drawn once the vendors' list is read) */
  ["the account card", async (p) => { await account(p); }, ["acct.gift", "acct.rewards", "acct.offsets", "acct.associate", "acct.loan", "acct.rename", "acct.place", "acct.repay", "acct.orders", "acct.order-for", "acct.note", "acct.also"]],
  /* 07 Dec 2026 (Vendors part 9): Add a note opens the vendor page's sheet from the account card: its field, its day, Send, Open the vault (the vault is shut) and Close */
  ["the account card's Add a note sheet", async (p) => { await account(p); await tap(p, "acct.note", "CX1-ZED"); await settle(p); }, ["vend.note-text", "vend.note-next", "vend.note-send", "vend.note-vault", "vend.sheet-close"], async (p) => { await tap(p, "vend.sheet-close"); await settle(p); }],
  /* 06 Dec 2026 (review round 1 of Part 8): the rows the first reading of this tool left out. A vendor's page: Lend or borrow, the end group's two rows and Log a purchase; a cancelled order's card under Ended: Reopen the order;
     a purchase's Change sheet: Other fields (closed after it is read) */
  ["a vendor's page", async (p) => { await tap(p, "nav.vendors"); await settle(p); await tap(p, "vend.open", "a:SP2-LUM"); await settle(p); await settle(p); }, ["vend.loan", "vend.rename", "vend.place", "vend.log"]],
  ["Ended, a cancelled order's card", async (p) => { await tap(p, "nav.orders"); await tap(p, "part.orders.ended"); await settle(p); await tap(p, "order.open", "row:s902"); await settle(p); }, ["order.reopen"]],
  ["a purchase's Change sheet", async (p) => { await tap(p, "nav.orders"); await tap(p, "part.orders.todo"); await settle(p); await tap(p, "order.open", "lot:p071"); await settle(p); await tap(p, "lot.change", "p071"); await settle(p); }, ["lot.other"], async (p) => { await tap(p, "vend.sheet-close"); await settle(p); }]
];
const measureRows = (page, acts) => page.evaluate((acts) => {
  const seen = [], bad = [], missing = [];
  for (const act of acts) {
    const c = [...document.querySelectorAll('[data-act="' + act + '"]')].find((n) => n.getClientRects().length > 0 && !n.closest("[hidden]"));
    if (!c) { missing.push(act); continue; }
    c.scrollIntoView({ block: "center", behavior: "instant" });
    const b = c.getBoundingClientRect(); seen.push(act);
    if (!(b.width >= 43.5 && b.height >= 43.5)) bad.push([act, Math.round(b.width), Math.round(b.height)]);
  }
  return { seen, bad, missing, overflow: document.documentElement.scrollWidth > innerWidth + 1 };
}, acts);
/* what the sheet draws: its box, the page's width, every control and whether it is a 44px target */
const measure = (page) => page.evaluate(() => {
  const dlg = document.getElementById("mfSheet");
  if (!dlg || dlg.hidden) return { error: "the forms' sheet is not up" };
  const r = dlg.getBoundingClientRect(), W = innerWidth, seen = [], bad = [];
  const visible = (n) => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== "hidden" && !n.closest("[hidden]");
  const target = (c) => (c.matches("input.amb-vh, input.amb-option__input") ? c.closest("label") || c : c.matches('input[type="checkbox"], input[type="radio"]') && c.closest("label") ? c.closest("label") : c);
  for (const c of dlg.querySelectorAll("button, a[href], input, select, textarea, [role=button]")) {
    if (!visible(c) && !(c.matches("input.amb-vh, input.amb-option__input") && c.closest("label") && visible(c.closest("label")))) continue;
    const t = target(c); if (!visible(t)) continue;
    t.scrollIntoView({ block: "center", behavior: "instant" });
    const b = t.getBoundingClientRect(); seen.push(c.getAttribute("data-act") || c.tagName);
    const big = b.width >= 43.5 && b.height >= 43.5;
    const at = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && (t.contains(e) || e.contains(t)); };
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    const hit = at(cx, cy - 21) && at(cx, cy + 21) && at(cx - 21, cy) && at(cx + 21, cy);
    if (!(big || hit)) bad.push([c.getAttribute("data-act") || c.tagName, Math.round(b.width), Math.round(b.height)]);
  }
  return { box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], W, inside: r.left >= -1 && r.right <= W + 1, overflow: document.documentElement.scrollWidth > innerWidth + 1,
    bodyOverflow: (() => { const b = dlg.querySelector(".amb-sheet__body"); return b.scrollWidth > b.clientWidth + 1; })(),
    wide: (() => { const b = dlg.querySelector(".amb-sheet__body"), br = b.getBoundingClientRect(); return [...b.querySelectorAll("*")].filter((n) => n.getClientRects().length && n.getBoundingClientRect().right > br.right + 1).slice(0, 3).map((n) => n.tagName + "." + String(n.className).split(" ").slice(0, 2).join(".") + " " + Math.round(n.getBoundingClientRect().right - br.right)); })(), controls: seen.length, bad, title: document.getElementById("mfT").textContent,
    shown: [...dlg.querySelectorAll("[data-form]")].filter((f) => !f.hidden).map((f) => f.getAttribute("data-form")).join() };
});

try {
  for (const [width, height, touch] of [[390, 844, true], [1180, 900, false], [1440, 900, false], [1920, 1080, false]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", isMobile: touch, hasTouch: touch });
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-act="nav.vendors"]');
    await settle(page); await settle(page);
    const rows = [];
    for (const [slug, go] of HOMES) {
      await go(page); await settle(page); await settle(page);
      const m = await measure(page);
      rows.push([slug, m]);
      report(!m.error && m.shown === slug && m.inside && !m.overflow && !m.bodyOverflow && m.bad.length === 0 && m.controls > 0,
        `${width}px ${slug}: sheet "${m.title}" inside the screen, no sideways scroll, every control a 44px target`, JSON.stringify(m.error ? m : { box: m.box, controls: m.controls, bad: m.bad.slice(0, 4), shown: m.shown, overflow: [m.overflow, m.bodyOverflow], wide: m.wide }));
      await close(page);
      const down = await page.evaluate(() => document.getElementById("mfSheet").hidden);
      if (!down) report(false, `${width}px ${slug}: Close shuts the sheet`);
    }
    for (const [name, go, acts, after] of ROWS) {
      await go(page); await settle(page); await settle(page);
      const m = await measureRows(page, acts);
      if (after) await after(page);
      report(m.missing.length === 0 && m.bad.length === 0 && !m.overflow && m.seen.length === acts.length, `${width}px ${name}: its form's row${acts.length > 1 ? "s" : ""} (${acts.join(", ")}) a 44px target, the page inside the screen`, JSON.stringify(m));
    }
    /* the measure is proved red: the same read under a rule that makes a control 20px high (a copy of the page that allows a style tag) finds it */
    if (width === 390) {
      const probe = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, bypassCSP: true });
      const q = await probe.newPage();
      await q.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" }); await q.waitForSelector('[data-act="nav.vendors"]'); await settle(q); await settle(q);
      await q.addStyleTag({ content: "#mfSheet .amb-pill, #mfSheet .amb-action, #mfSheet .amb-setting, #mfSheet .amb-input { min-height: 20px !important; height: 20px !important; padding-block: 0 !important; }" });
      await HOMES[4][1](q); await settle(q); await settle(q);
      const bad = await measure(q);
      report(!!bad.error || bad.bad.length > 0, `${width}px independent 20px control mutation is red`, JSON.stringify(bad.bad && bad.bad.slice(0, 2)));
      /* and the rows' measure: the same rule on the page's own rows makes a row 20px high */
      await q.addStyleTag({ content: ".amb-setting, .amb-action { min-height: 20px !important; height: 20px !important; padding-block: 0 !important; }" });
      await closeAny(q); await tap(q, "nav.shop"); await tap(q, "part.shop.pricing"); await settle(q);
      const rowsBad = await measureRows(q, ["shop.sizes", "shop.reminders"]);
      report(rowsBad.bad.length > 0, `${width}px independent 20px row mutation is red`, JSON.stringify(rowsBad.bad.slice(0, 2)));
      /* 07 Dec 2026 (Vendors part 9): and the same rule on the note sheet's pill and Close makes them 20px high, which the sheet's measure finds */
      await q.addStyleTag({ content: ".amb-pill, .amb-circle { min-height: 20px !important; height: 20px !important; padding-block: 0 !important; }" });
      await account(q); await tap(q, "acct.note", "CX1-ZED"); await settle(q);
      const sheetBad = await measureRows(q, ["vend.note-send", "vend.sheet-close"]);
      report(sheetBad.bad.length > 0, `${width}px independent 20px note sheet mutation is red`, JSON.stringify(sheetBad.bad.slice(0, 2)));
      await probe.close();
    }
    report(rows.length === HOMES.length, `${width}px every form was opened from its home (${rows.length})`);
    await page.close();
  }
} finally { await browser.close(); server.close(); }
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
