/* test/record-retired.mjs: VENDORS PART 8, RECORD RETIRED (docs/plan-vendors.html "Record retired: every form's new home", "One word a spot", "How it is proved"; built 06 Dec 2026).
 * RECORD IS NOT A PLACE ANY MORE. Each of its forms is drawn once, by the function that always drew it, into the forms' sheet (stmt/owner.js formSheetBuild, one native dialog, #makerInputs its body) and shown there
 * alone from its home's row, which keeps the act of every control of the form (the record.* names outlive the place, as shop.* outlived Shop) and posts the body the form always posted. Each check is red under its
 * own mutation (test/record-retired.mutations.json):
 *   A   every form opens from its new home, its title the home's word, its fields filled where the home knows them:
 *       A1 the account card (Gift, Rewards, Offsets, Make an associate, Lend or borrow, Change a name or place, Place on the map), each with the card's code in it; A2 a loan's row on either page opens Repayment with that loan chosen,
 *       a vendor's page has Lend or borrow and the end group's two rows; A3 New customer and New vendor at the head of their lists, the Role set; A4 Stock by book's Count the shelf; A5 Settings' Pricing, Printed sizes and Desk reminders;
 *       A6 a row of Ledger check and #row/<rid> open Change a row, whose Other fields open Correct a row; A7 a cancelled order's row under Ended opens Reopen an order, and a lot's Change sheet has Other fields
 *   B   what each form posts is what it posted: the route and the body, key for key, from the form opened at its new home, its acts and keys kept
 *   C   the old addresses land where the plan says (#record and #record/entry on Vendors, #record/customers on Customers, #record/pricing on Settings, Pricing, #record/approve on Approve), #row/<rid> and #tip/<id> open their forms
 *   D   no jump to Record is left: no place, strip, part, menu or act of it in the page, no showPlace to it in the script, and the rail draws five places
 *   E   a kept entry opens its form: the banner and the Soon card open the form of the entry in the forms' sheet with its card above it, an entry with no form of its own opens its account, a purchase opens Log a purchase
 *   F   the words: Correct a row offers Change the figures, Record goods or cash moved and Cancel the order and no Payment, Receipt or Default; the five refusals that sent him to Record send him to New vendor or New customer; no screen
 *       says "supplier" in any case, "Paid the supplier", "Nothing arrived", "Received" alone on a purchase, or Record as a place
 *   G   the acts: every new control carries an act in the table of docs/STATEMENTS.md, the table no longer holds the menu's, and the forms' sheet is audited with the rest
 * The page is the maker harness's (test/maker-act.mjs), every code and figure invented. */
import { readFileSync } from "node:fs";
import { richOwnerPage, byAct, enter, openForm, wakeForms, formSheet, formSheetOpen, closeFormSheet, answerSheets, actAudit, docActs, FORM_ROW, tile, unlockPage } from "./maker-act.mjs";
import { ORDERS_LIST } from "./vendor-fixtures.mjs";

const J = JSON.stringify;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const OWNER_JS = readFileSync(new URL("../stmt/owner.js", import.meta.url), "utf8"), PAGE_JS = readFileSync(new URL("../stmt/page.js", import.meta.url), "utf8");
const STOCK = { ok: true, today: "2026-12-05", books: { salt: { shelf: 40, commit: 4, free: 36, transit: 0, coverDays: null, light: "green" }, oil: { shelf: 6, commit: 2, free: 4, transit: 10, coverDays: 9, light: "amber" } }, by: {} };
/* a book row the Ledger holds, a sale a customer has no site order for, and a cancelled one, as the review reads them */
const bookRow = (rid, stage, f) => ({ rid, party: "CX3-ZED", product: "salt", date: "2026-10-10", key: "CX3-ZED|2026-10-10|200|" + rid, qty: 1, total: 200, delivery: 0, paid: 0, owed: 200, handed: 0, left: 1, waiting: 0, stage, ...f });
const catalogue = (j) => {
  j.catalog.rows = [{ rid: "s901", party: "CX1-ZED", product: "salt", date: "2026-09-01", qty: 2, total: 200, direction: "SELL", cash: 0, movedUnits: 0, delivery: 0, handover: "collected" }];
  j.catalog.tips = [{ id: "dup:CX2-ZED:2026-09-17", title: "Another tip", hush: null }, { id: "dup:CX1-ZED:2026-09-16", title: "A tip", hush: null }];
  j.catalog.rows.push({ rid: "p071", party: "SP2-LUM", product: "oil", date: "2026-11-22", qty: 50, total: 380, direction: "BUY", cash: 228, movedUnits: 20, freight: 6 });
  /* a form's Who starts on the first party, so the account's own code is never the first: a row that fills nothing is a red check, not a default that happens to be right */
  j.catalog.parties = ["SD5-NOR", "SP2-LUM", ...j.catalog.parties.filter((c) => c !== "SD5-NOR" && c !== "SP2-LUM")];
  return j;
};
const extra = (route) => (route === "/all/maker/stock" ? STOCK : route === "/all/maker/vendors" ? { ok: true, reading: ORDERS_LIST } : undefined);
const open = async (pageWork, o = {}) => {
  const p = await richOwnerPage({ pageWork, probe: true, inputsAnswer: catalogue, extra, ...o });
  p.asked = []; answerSheets(p.w, p.asked, () => true);
  await p.work.quiet(); await p.work.quiet();
  return p;
};
const settle = async (p) => { for (let i = 0; i < 4; i++) await p.work.quiet(); };
const fire = (p, c) => { c.dispatchEvent(new p.w.Event("input", { bubbles: true })); c.dispatchEvent(new p.w.Event("change", { bubbles: true })); };
const put = (p, root, act, v) => { const c = byAct(root, act); c.value = v; fire(p, c); return c; };
const shownIn = (el) => { for (let e = el; e && e.tagName !== "BODY"; e = e.parentElement) if (e.hidden || e.getAttribute("hidden") !== null) return false; return !!el; };
/* the form the forms' sheet is showing: its slug, its title, and whether the sheet is up */
const sheetNow = (p) => {
  const open = formSheetOpen(p.d), shown = [...p.d.querySelectorAll("#makerInputs section[data-form]")].filter((s) => !s.hidden).map((s) => s.getAttribute("data-form"));
  return { open, forms: shown.join(), title: t(p.d.getElementById("mfT")) };
};
const posted = (p, route) => p.posts.filter((x) => x.route === route).map((x) => { const b = { ...x.body }; delete b.at; return b; });

export async function run({ ok, pageWork }) {
  const guarded = async (name, body) => { try { await body(); } catch (e) { ok(false, "block " + name + " stopped on an error: " + (e && e.stack)); } };

  /* ---- A: every form opens from its new home ---- */
  await guarded("A1", async () => {
    const p = await open(pageWork);
    try {
      const seen = {};
      const want = { gift: ["Gift", "record.gift.party"], rewards: ["Rewards", null], offsets: ["Offsets", null], "make-an-associate": ["Make an associate", "record.appoint.customer"], loan: ["Loan", "record.loan.party"],
        "change-a-name-or-place": ["Name or place", "record.amend-id.party"], "place-on-the-map": ["Map point", "record.place.party"] };
      for (const slug of Object.keys(want)) {
        await openForm(p, slug, { user: "abcd-efgh" });
        const form = p.d.querySelector('#makerInputs [data-form="' + slug + '"]'), pick = want[slug][1] && form && byAct(form, want[slug][1]);
        seen[slug] = [sheetNow(p), pick ? pick.value : "n/a", byAct(p.d.getElementById("aopen"), FORM_ROW[slug], "CX1-ZED") ? "row" : "no row"];
        await closeFormSheet(p);
      }
      const good = Object.entries(want).every(([slug, [title, pick]]) => seen[slug][0].open && seen[slug][0].forms === slug && seen[slug][0].title === title && (!pick || seen[slug][1] === "CX1-ZED") && seen[slug][2] === "row");
      ok(good, "A1 the account card opens Gift, Rewards, Offsets, Make an associate, Lend or borrow, Change a name or place and Place on the map, each in the forms' sheet alone, titled by its home's word, with the card's code in it, from a row keyed by the code: " + J(seen));
      const sheetAfter = sheetNow(p);
      ok(!sheetAfter.open && sheetAfter.forms === "" && !shownIn(p.d.getElementById("mfSheet")), "A1b Close shuts the forms' sheet and shows no form: " + J(sheetAfter));
    } finally { p.w.close(); }
  });

  await guarded("A2", async () => {
    const p = await open(pageWork);
    try {
      await openForm(p, "repayment", { loan: "loan-1" });
      const f = p.d.querySelector('#makerInputs [data-form="repayment"]');
      ok(sheetNow(p).forms === "repayment" && sheetNow(p).title === "Repayment" && byAct(f, "record.repay.loan").value === "loan-1", "A2 a loan's row on the account card opens Repayment with that loan chosen: " + J([sheetNow(p), byAct(f, "record.repay.loan").value]));
      await closeFormSheet(p);
      const vp = p.d.getElementById("vopen"), vend = {};
      for (const [act, slug, pick, title] of [["vend.loan", "loan", "record.loan.party", "Loan"], ["vend.rename", "change-a-name-or-place", "record.amend-id.party", "Name or place"], ["vend.place", "place-on-the-map", "record.place.party", "Map point"]]) {
        await closeFormSheet(p);
        byAct(p.d, "nav.vendors").click(); await settle(p);
        if (!vp.querySelector("[data-vendor]")) { byAct(p.d, "vend.open", "a:SP2-LUM").click(); await settle(p); }
        const row = byAct(vp, act, "SP2-LUM"); if (row) { row.click(); await p.work.quiet(); }
        const form = p.d.querySelector('#makerInputs [data-form="' + slug + '"]');
        vend[slug] = [!!row, sheetNow(p).forms, sheetNow(p).title, form ? byAct(form, pick).value : null, title];
      }
      ok(Object.values(vend).every(([has, forms, title, code, want]) => has && forms && title === want && code === "SP2-LUM"), "A2b a vendor's page opens Lend or borrow, Change a name or place and Place on the map with its code in them: " + J(vend));
    } finally { p.w.close(); }
  });

  await guarded("A3", async () => {
    const p = await open(pageWork);
    try {
      await openForm(p, "new-customer");
      const kind = () => p.d.querySelector('#makerInputs [data-form="new-customer"] input[data-act="record.add-id.role"]:checked');
      const asCustomer = [sheetNow(p), kind() && kind().value];
      await closeFormSheet(p);
      await openForm(p, "new-customer", { vendor: true });
      const asVendor = [sheetNow(p), kind() && kind().value];
      ok(asCustomer[0].forms === "new-customer" && asCustomer[0].title === "New customer" && asCustomer[1] === "customer" && asVendor[0].forms === "new-customer" && asVendor[0].title === "New vendor" && asVendor[1] === "supplier",
        "A3 New customer at the head of Customers opens the Add ID form with Role Customer, and New vendor at the head of Vendors the same form, titled New vendor, with Role Vendor (the stored kind stays supplier): " + J([asCustomer, asVendor]));
    } finally { p.w.close(); }
  });

  /* a vendor sent from New vendor is not on Vendors' list until its Add ID is approved, so the sent state offers Log a purchase for its code */
  await guarded("A3b", async () => {
    const p = await open(pageWork, { slip: true });
    try {
      const form = await openForm(p, "new-customer", { vendor: true });
      await unlockPage(p.w, p.work, p.slipPass);
      put(p, form, "record.add-id.name", "Zed Tester"); put(p, form, "record.add-id.place", "Pudu");
      byAct(form, "record.add-id.send").click(); await settle(p);
      const sentBody = posted(p, "/all/maker/inputs/add-id")[0], row = form.querySelector('[data-act="vend.log-new"]');
      const code = row && row.getAttribute("data-key");
      const hadNone = !byAct(p.d.getElementById("vlist"), "vend.log", code || "none");
      if (row) { row.click(); await settle(p); }
      const sh = p.d.getElementById("vSheet");
      ok(!!sentBody && sentBody.kind === "supplier" && !!row && /^S[A-Z0-9]+-/.test(code) && hadNone && !formSheetOpen(p.d) && !!sh && t(sh.querySelector(".amb-sheet__title")) === "Log a purchase" && t(sh.querySelector(".amb-setting__value")) === code,
        "A3b once a vendor's Add ID is sent, the form offers Log a purchase for its code, which is on no list yet, and the sheet opens for it with the form shut: " + J([sentBody && sentBody.kind, code, hadNone, sh && t(sh.querySelector(".amb-sheet__title"))]));
    } finally { p.w.close(); }
  });

  await guarded("A4", async () => {
    const p = await open(pageWork);
    try {
      await openForm(p, "stock-count");
      ok(sheetNow(p).forms === "stock-count" && sheetNow(p).title === "Stock count" && !!byAct(p.d.getElementById("nStock"), "need.count"), "A4 Needs you's Stock by book has one row, Count the shelf, which opens the Stock count form: " + J(sheetNow(p)));
    } finally { p.w.close(); }
  });

  await guarded("A5", async () => {
    const p = await open(pageWork);
    try {
      const strip = [...p.d.querySelectorAll('.aparts[data-place="shop"] button')].map((b) => b.getAttribute("data-part"));
      await openForm(p, "printed-sizes"); const sizes = sheetNow(p); await closeFormSheet(p);
      await openForm(p, "desk-reminders"); const tips = sheetNow(p);
      ok(strip.includes("pricing") && strip.indexOf("pricing") === strip.indexOf("group") + 1 && sizes.forms === "printed-sizes" && sizes.title === "Printed sizes" && tips.forms === "desk-reminders" && tips.title === "Desk reminders",
        "A5 Settings has Pricing after Group orders, with Printed sizes and Desk reminders, each one row opening its form: " + J([strip, sizes, tips]));
    } finally { p.w.close(); }
  });

  await guarded("A6", async () => {
    const p = await open(pageWork);
    try {
      await openForm(p, "sale-or-purchase", { row: "s901" });
      const f = p.d.querySelector('#makerInputs [data-form="sale-or-purchase"]'), pick = byAct(f, "record.trade.edit");
      ok(sheetNow(p).forms === "sale-or-purchase" && sheetNow(p).title === "Change a row" && pick.value === "s901", "A6 #row/<rid>, the Desk's road to a row, opens Change a row on it: " + J([sheetNow(p), pick.value]));
      byAct(f, "record.trade.other").click(); await p.work.quiet();
      ok(sheetNow(p).forms === "correct-a-row" && byAct(p.d.querySelector('#makerInputs [data-form="correct-a-row"]'), "record.amend.row").value === "s901", "A6b its Other fields open Correct a row on the same row: " + J(sheetNow(p)));
      await closeFormSheet(p);
      /* a row of Ledger check: its reference opens the same sheet */
      const led = await open(pageWork, { extra: (route) => (route === "/all/maker/ledger" ? { ok: true, version: 1, orders: 1, open: [{ rid: "s901", date: "2026-09-01", customer: "CX1-ZED", product: "salt", qty: 2, total: 200, owed: 200, advance: 0, moved: 0, stage: "Agreed" }], pending: [], recent: [] } : extra(route)) });
      try {
        byAct(led.d, "bar.ledger").click(); await led.work.quiet();
        const ref = byAct(led.d, "ledger.open", "s901"); if (ref) { ref.click(); await led.work.quiet(); }
        ok(!!ref && sheetNow(led).forms === "sale-or-purchase" && byAct(led.d.querySelector('#makerInputs [data-form="sale-or-purchase"]'), "record.trade.edit").value === "s901", "A6c a row's reference on Ledger check opens Change a row on it: " + J(sheetNow(led)));
      } finally { led.w.close(); }
    } finally { p.w.close(); }
  });

  await guarded("A7", async () => {
    const rows = (j) => ({ ...j, rows: [bookRow("rw-9", "ended", { cancelled: true, owed: 0, left: 0 })] });
    const p = await open(pageWork, { review: rows, inputsAnswer: (j) => { catalogue(j); const cancelled = (rid, party, date, on, qty, total) => ({ rid, party, product: "salt", date, qty, total, paid: 0, movedUnits: 0, cancelledOn: on });
      j.catalog.revivable = [cancelled("rw-8", "CX2-ZED", "2026-10-08", "2026-10-09", 1, 100), cancelled("rw-9", "CX3-ZED", "2026-10-10", "2026-10-11", 1, 200), cancelled("p077", "SF4-DAL", "2026-11-15", "2026-11-20", 5, 300)]; return j; } });
    try {
      byAct(p.d, "nav.orders").click(); await p.work.quiet(); byAct(p.d, "part.orders.ended").click(); await p.work.quiet();
      const card = byAct(p.d, "order.open", "row:rw-9"); if (card) { card.click(); await settle(p); }
      const row = byAct(p.d, "order.reopen", "rw-9");
      if (row) { row.click(); await p.work.quiet(); }
      const f = p.d.querySelector('#makerInputs [data-form="reopen-a-cancelled-order"]');
      ok(!!row && sheetNow(p).forms === "reopen-a-cancelled-order" && sheetNow(p).title === "Reopen an order" && f && byAct(f, "record.revive.row").value === "rw-9", "A7 a cancelled order's card under Ended has Reopen the order, which opens Reopen an order on it: " + J(sheetNow(p)));
      await closeFormSheet(p);
      /* a purchase cancelled with nothing paid or received: its card under Ended has the same row, which opens the same form on the lot's row */
      byAct(p.d, "nav.orders").click(); await p.work.quiet(); byAct(p.d, "part.orders.ended").click(); await p.work.quiet();
      const lotCard = byAct(p.d, "order.open", "lot:p077"); if (lotCard) { lotCard.click(); await settle(p); }
      const lotRow = byAct(p.d, "order.reopen", "p077"); if (lotRow) { lotRow.click(); await p.work.quiet(); }
      const lf = p.d.querySelector('#makerInputs [data-form="reopen-a-cancelled-order"]');
      ok(!!lotRow && sheetNow(p).forms === "reopen-a-cancelled-order" && lf && byAct(lf, "record.revive.row").value === "p077", "A7c a purchase cancelled with nothing paid or received has Reopen the order on its card under Ended, which opens Reopen an order on the lot's row: " + J([!!lotRow, sheetNow(p), lf && byAct(lf, "record.revive.row").value]));
      await closeFormSheet(p);
      /* a purchase's Change sheet: Other fields */
      byAct(p.d, "nav.orders").click(); await p.work.quiet(); byAct(p.d, "part.orders.todo").click(); await p.work.quiet();
      const open0 = byAct(p.d, "order.open", "lot:p071"); if (open0) { open0.click(); await p.work.quiet(); }
      const change = byAct(p.d, "lot.change", "p071"); if (change) { change.click(); await p.work.quiet(); }
      const other = byAct(p.d.getElementById("vSheet") || p.d, "lot.other", "p071");
      if (other) { other.click(); await p.work.quiet(); }
      ok(!!other && !p.d.getElementById("vSheet") && sheetNow(p).forms === "sale-or-purchase" && byAct(p.d.querySelector('#makerInputs [data-form="sale-or-purchase"]'), "record.trade.edit").value === "p071",
        "A7b a purchase's Change sheet has Other fields, which shuts it and opens Change a row on the lot's row, where a lowered cash paid, the day, the book and the vendor are changed: " + J([!!other, sheetNow(p)]));
    } finally { p.w.close(); }
  });

  /* the line saying what a form is for stands once under its heading, whether the form had it or the page gave it, and the heading is read aloud and not drawn */
  await guarded("A8", async () => {
    const p = await open(pageWork);
    try {
      await wakeForms(p.d, p.work);
      const forms = [...p.d.querySelectorAll("#makerInputs section.maker-input[data-form]")];
      const lines = forms.map((f) => [f.getAttribute("data-form"), [...f.querySelectorAll("p.msg")].filter((x) => x.parentElement === f && !x.closest(".unsent")).length, f.querySelector("h3").classList.contains("amb-vh")]);
      ok(forms.length >= 15 && lines.every(([, n, vh]) => n >= 1 && vh) && t(forms.find((f) => f.getAttribute("data-form") === "stock-count").querySelector("h3").nextElementSibling) === "Units on the shelf, by book.",
        "A8 each of the forms stands under a line saying what it is for and a heading read aloud, drawn by its title in the sheet's head: " + J(lines.filter(([, n, vh]) => n < 1 || !vh)) + " of " + forms.length);
    } finally { p.w.close(); }
  });

  /* ---- B: what each form posts ---- */
  await guarded("B", async () => {
    const p = await open(pageWork, { bare: true, review: (j) => ({ ...j, rows: [bookRow("row-3", "ended", { cancelled: true, owed: 0, left: 0 })] }) });
    try {
      const sent = async (slug, o, fill, act, route) => {
        const form = await openForm(p, slug, o); const from = p.posts.length;
        fill(form); byAct(form, act).click(); await p.work.quiet(); await p.work.quiet();
        const got = p.posts.slice(from).filter((x) => x.route === route).map((x) => { const b = { ...x.body }; delete b.at; return b; });
        await closeFormSheet(p);
        return got;
      };
      const R = "/all/maker/inputs/";
      const out = {};
      out.loan = await sent("loan", { user: "abcd-efgh" }, (f) => { put(p, f, "record.loan.date", "2026-10-01"); put(p, f, "record.loan.amount", "3"); }, "record.loan.send", R + "loan");
      out.gift = await sent("gift", { user: "abcd-efgh" }, (f) => { put(p, f, "record.gift.date", "2026-10-02"); put(p, f, "record.gift.units", "2"); }, "record.gift.send", R + "gift");
      out.count = await sent("stock-count", {}, (f) => { put(p, f, "record.count.date", "2026-10-03"); put(p, f, "record.count.units", "12"); }, "record.count.send", R + "stock-count");
      out.repay = await sent("repayment", { user: "abcd-efgh", loan: "loan-1" }, (f) => { put(p, f, "record.repay.date", "2026-10-04"); put(p, f, "record.repay.amount", "2"); }, "record.repay.send", R + "repay");
      out.hush = await sent("desk-reminders", {}, (f) => { put(p, f, "record.tip.tip", "dup:CX1-ZED:2026-09-16"); }, "record.tip.send", R + "hush");
      out.sizes = await sent("printed-sizes", {}, (f) => { const tick = byAct(f, "record.house.size", "5"); if (tick) { tick.checked = false; fire(p, tick); } }, "record.house.send", R + "house-sizes");
      out.revive = await sent("reopen-a-cancelled-order", { row: "row-3" }, (f) => { put(p, f, "record.revive.row", "row-3"); put(p, f, "record.revive.date", "2026-10-05"); }, "record.revive.send", R + "ledger-amend");
      const want = {
        loan: [{ form: "salt", direction: "in", code: "CX1-ZED", date: "2026-10-01", amount: 3, product: "salt" }],
        gift: [{ product: "salt", code: "CX1-ZED", date: "2026-10-02", qty: 2, movedUnits: 2, handover: null }],
        count: [{ product: "salt", date: "2026-10-03", qty: 12 }],
        repay: [{ loan: "loan-1", date: "2026-10-04", amount: 2 }],
        hush: [{ id: "dup:CX1-ZED:2026-09-16", until: out.hush[0] && out.hush[0].until }],
        sizes: [{ product: "salt", hide: [5] }],
        revive: [{ rid: "row-3", kind: "Correction", date: "2026-10-05", fields: { cancelled: false, cancelledOn: null } }]
      };
      const bad = Object.keys(want).filter((k) => J(out[k]) !== J(want[k]));
      ok(bad.length === 0, "B each form, opened from its new home, posts to its route the body it posted on Record, key for key: " + J(bad.map((k) => [k, out[k], want[k]])));
    } finally { p.w.close(); }
  });

  /* ---- C: the old addresses ---- */
  await guarded("C", async () => {
    const where = (p) => {
      const place = [...p.d.querySelectorAll(".place[aria-current='page']")].map((b) => b.getAttribute("data-m"))[0] || "";
      const part = [...p.d.querySelectorAll(".aparts button[aria-pressed='true']")].map((b) => b.parentNode.getAttribute("data-place") + "/" + b.getAttribute("data-part")).join(" ");
      return place + " " + part;
    };
    const p = await open(pageWork);
    try {
      const go = async (hash) => { p.w.location.hash = hash; p.w.dispatchEvent(new p.w.Event("hashchange")); await p.work.quiet(); await p.work.quiet(); return [p.w.__owner("placeNow+'/'+partNow"), formSheetOpen(p.d)]; };
      const got = {};
      for (const h of ["#record", "#record/entry", "#record/customers", "#record/pricing", "#record/approve", "#row/s901", "#tip/dup:CX1-ZED:2026-09-16"]) { await go("#needs"); got[h] = await go(h); }
      const want = { "#record": ["vendors/vendors", false], "#record/entry": ["vendors/vendors", false], "#record/customers": ["customers/accounts", false], "#record/pricing": ["shop/pricing", false], "#record/approve": ["orders/approve", false],
        "#row/s901": [got["#row/s901"][0], true], "#tip/dup:CX1-ZED:2026-09-16": [got["#tip/dup:CX1-ZED:2026-09-16"][0], true] };
      ok(J(got) === J(want), "C the old addresses land on the new homes: #record and #record/entry on Vendors, #record/customers on Customers, #record/pricing on Settings, Pricing, #record/approve on Approve, and #row and #tip open their forms: " + J(got));
      const tip = p.d.querySelector('#makerInputs [data-form="desk-reminders"]'), row = p.d.querySelector('#makerInputs [data-form="sale-or-purchase"]');
      ok(byAct(tip, "record.tip.tip").value === "dup:CX1-ZED:2026-09-16" && sheetNow(p).forms === "desk-reminders", "C2 #tip/<id> opens Desk reminders with that reminder chosen: " + J(sheetNow(p)));
      await go("#needs"); await go("#row/s901");
      ok(sheetNow(p).forms === "sale-or-purchase" && byAct(row, "record.trade.edit").value === "s901", "C3 #row/<rid> opens Change a row on that row: " + J(sheetNow(p)));
    } finally { p.w.close(); }
  });

  /* ---- D: no jump to Record is left ---- */
  await guarded("D", async () => {
    const p = await open(pageWork);
    try {
      const d = p.d, strips = [...d.querySelectorAll(".aparts")].map((s) => s.getAttribute("data-place")), rail = [...d.querySelectorAll("#roster .amb-tabbar .place")].map((b) => b.getAttribute("data-m"));
      ok(!d.getElementById("oRecord") && !d.getElementById("makerMenu") && !d.getElementById("makerFormGrid") && !d.getElementById("makerFormBack") && !strips.includes("record") && J(rail) === J(["needs", "orders", "customers", "vendors", "shop"]) && !d.querySelector('[data-in^="record"]')
        && !d.querySelector('[data-act="record.form"], [data-act^="part.record."], [data-act="nav.record"]') && p.w.__owner("typeof PARTS.record") === "undefined",
      "D1 the page draws no Record place, strip, part, menu, grid, way back or act of them, and the rail draws five places: " + J([strips, rail]));
      const jumps = [...OWNER_JS.matchAll(/showPlace\(\s*['"]record['"]/g)].length + [...OWNER_JS.matchAll(/\bretainedPart\b|\brecordMenu\b|\bmenuCount\b|\bunsentParts\b/g)].length + [...PAGE_JS.matchAll(/\boRecord\b|"record"\s*[:,\]]/g)].length;
      const place = p.w.__owner("ADDR.record.join('/')");
      ok(jumps === 0 && place === "vendors/", "D2 no script jumps to Record, and the old address is an alias to Vendors: " + J([jumps, place]));
      /* the layer the page is served with holds no rule for the retired menu, pane, grid or way back, which the page no longer draws */
      const css = [...d.querySelectorAll("style")].map((s) => s.textContent).join("\n");
      ok(css.length > 20000 && !/\.(recgrid|recpane|reclist|recnone|mfig|formmenu|formlist|formrow)\b|makerFormBack/.test(css), "D3 the page's own layer holds no rule for Record's menu, pane, grid or way back (" + css.length + " characters read)");
    } finally { p.w.close(); }
  });

  /* ---- E: a kept entry opens its form ---- */
  await guarded("E", async () => {
    const KEEP = "saltMakerPending:/all/maker/inputs/";
    const entry = (k, body) => [KEEP + k, J({ path: "/all/maker/inputs/" + k, body: { at: "2026-10-09T05:00:00.000Z", ...body } })];
    const kinds = { "stock-count": ["stock-count", { product: "salt", date: "2026-10-09", qty: 4 }], loan: ["loan", { form: "cash", direction: "in", code: "CX1-ZED", date: "2026-10-01", amount: 5 }],
      gift: ["gift", { product: "salt", code: "CX1-ZED", date: "2026-10-01", qty: 1, movedUnits: 1 }], repay: ["repayment", { loan: "loan-1", date: "2026-10-04", amount: 2 }],
      redeem: ["rewards", { code: "AX1-ZED", date: "2026-10-04" }], offset: ["offsets", { code: "AX1-ZED", rid: "off-1", date: "2026-10-04" }],
      hush: ["desk-reminders", { id: "dup:CX1-ZED:2026-09-16", until: "2026-12-01" }], "house-sizes": ["printed-sizes", { product: "salt", hide: [5] }],
      "ledger-amend": ["sale-or-purchase", { rid: "row-1", kind: "Correction", date: "2026-10-04", fields: { qty: 3 } }], sale: ["sale-or-purchase", { product: "salt", party: "CX2-ZED", date: "2026-10-01", qty: 5, total: 58 }] };
    const seen = {};
    for (const [k, [slug, body]] of Object.entries(kinds)) {
      const p = await open(pageWork, { retained: [entry(k, body)], bare: true });
      try {
        byAct(p.d, "nav.needs").click(); await p.work.quiet();
        const card = byAct(p.d, "need.unsent", "u:/all/maker/inputs/" + k); if (card) { card.click(); await p.work.quiet(); }
        const sec = p.d.querySelector('#makerInputs section.unsent[data-key="' + k + '"]');
        seen[k] = [sheetNow(p).forms, !!sec && shownIn(sec), sec ? [...sec.querySelectorAll("button")].map((b) => b.getAttribute("data-act")).filter((a) => /retained/.test(a)).join() : null];
        if (seen[k][0] !== slug) seen[k].push("wanted " + slug);
      } finally { p.w.close(); }
    }
    const bad = Object.entries(kinds).filter(([k, [slug]]) => !(seen[k][0] === slug && seen[k][1] && /record\.retained\.retry/.test(seen[k][2]) && /record\.retained\.cancel/.test(seen[k][2])));
    ok(bad.length === 0, "E1 the Soon card of a kept entry opens its own form in the forms' sheet, its card (Resend, Discard) shown above the form: " + J(bad.map(([k]) => [k, seen[k]])));
    /* one kept entry: the banner's own Open */
    const [k1, b1] = kinds.loan, p1 = await open(pageWork, { retained: [entry("loan", b1)], bare: true });
    try {
      byAct(p1.d, "unsent.open").click(); await p1.work.quiet();
      ok(sheetNow(p1).forms === "loan" && sheetNow(p1).open, "E2 the banner over every place, with one entry kept, opens that entry's form: " + J(sheetNow(p1)));
    } finally { p1.w.close(); }
    /* a customer's % and a partner have no form of their own: their account opens */
    const p2 = await open(pageWork, { retained: [entry("tier-set", { code: "CX1-ZED", product: "salt", value: 0.1 })], bare: true });
    try {
      byAct(p2.d, "unsent.open").click(); await p2.work.quiet();
      ok(!formSheetOpen(p2.d) && p2.w.__owner("placeNow") === "customers" && !!p2.d.querySelector('#aopen [data-acct="abcd-efgh"]'), "E3 a kept customer's % opens that customer's account, where its Send stands: " + p2.w.__owner("placeNow"));
    } finally { p2.w.close(); }
    /* a kept purchase opens Log a purchase */
    const p3 = await open(pageWork, { retained: [entry("purchase", { product: "salt", party: "SP2-LUM", date: "2026-12-01", qty: 2, total: 20, cash: 0, movedUnits: 0, handover: null, freight: 0 })], bare: true });
    try {
      byAct(p3.d, "unsent.open").click(); await p3.work.quiet(); await p3.work.quiet();
      ok(!!p3.d.getElementById("vSheet") && !formSheetOpen(p3.d) && /Log a purchase/.test(t(p3.d.querySelector("#vSheet .amb-sheet__title"))), "E4 a kept purchase opens Log a purchase, not the forms' sheet: " + t(p3.d.querySelector("#vSheet .amb-sheet__title")));
    } finally { p3.w.close(); }
  });

  /* ---- F: the words ---- */
  await guarded("F", async () => {
    const p = await open(pageWork, { review: (j) => ({ ...j, drafts: [...(j.drafts || []), { id: "d-sup", status: "pending", collection: "purchases", product: "salt", qty: 2, total: 20, entry: { type: "BUY", party: "SD5-NOR", date: "2026-12-04" }, row: { qty: 2, total: 20 }, cost: { total: 20 },
      margin: null, flags: ["The supplier delivered nothing, a supplier default is not booked."] },
    /* a payment and a receipt on a purchase waiting under Approve, whose verbs are the word table's: Payment made and Goods received */
    { id: "d-pay", status: "pending", collection: "purchases", amends: "p090", amendKind: "Payment", product: "oil", qty: 0, total: 0, entry: { type: "BUY", party: "SP2-LUM", date: "2026-12-04", payload: { kind: "Payment", cash: 50, kg: 0 } }, row: { qty: 20, total: 152 }, cost: { total: 0 }, margin: null, flags: [] },
    { id: "d-rec", status: "pending", collection: "purchases", amends: "p091", amendKind: "Receipt", product: "salt", qty: 5, total: 0, entry: { type: "BUY", party: "SD5-NOR", date: "2026-12-04", payload: { kind: "Receipt", cash: 0, kg: 5 } }, row: { qty: 12.5, total: 650 }, cost: { total: 0 }, margin: null, flags: [] }] }) });
    try {
      const d = p.d, go = async (act, key) => { const c = byAct(d, act, key); if (c) { c.click(); await p.work.quiet(); } return !!c; };
      /* the correct-a-row kinds */
      await wakeForms(d, p.work);
      const ed = d.querySelector('#makerInputs [data-form="correct-a-row"]');
      put(p, ed, "record.amend.row", "row-1");
      const kinds = [...ed.querySelectorAll('input[data-act="record.amend.kind"]')].map((r) => r.value);
      const words = t(ed);
      ok(J(kinds) === J(["Correction", "Fulfilment", "Cancellation"]) && /Change the figures/.test(words) && /Record goods or cash moved/.test(words) && /Cancel the order/.test(words) && !/Paid the supplier|Nothing arrived|Receipt|Payment|Default/.test(words),
        "F1 Correct a row offers three kinds, Change the figures, Record goods or cash moved and Cancel the order, and no Payment, Receipt or Default, Paid the supplier or Nothing arrived: " + J([kinds, words.slice(0, 160)]));
      /* the five refusals */
      const sayings = [];
      for (const [raw, route] of [["Choose a buyer on the roster. Register a new buyer under Salt Admin > Add ID first, then pick the code.", "customers"], ["Choose a supplier on the roster. Register a new supplier under Salt Admin > Add ID first, then pick the code.", "vendors"],
        ["Choose an end buyer on the roster, or leave End customer as Not named. Register a new end buyer under Salt Admin > Add ID first, then pick the code.", "customers"], ["Choose a referrer on the roster. Register a new referrer under Salt Admin > Add ID first, then pick the code.", "customers"],
        ["Choose an associate on the roster. Register a new associate under Salt Admin > Add ID first, then pick the code.", "customers"]]) {
        p.refuse["/all/maker/inputs/gift"] = raw;
        await openForm(p, "gift", { user: "abcd-efgh" });
        const f = d.querySelector('#makerInputs [data-form="gift"]'); put(p, f, "record.gift.units", "1"); byAct(f, "record.gift.send").click(); await p.work.quiet(); await p.work.quiet();
        sayings.push([route, t(f.querySelector('[role="status"]'))]);
        await closeFormSheet(p);
      }
      const refusalsOk = sayings.every(([route, said]) => !/Record|supplier/i.test(said) && (route === "vendors" ? /New vendor, at the head of Vendors/.test(said) && /vendor/.test(said) : /New customer, at the head of Customers/.test(said)));
      ok(refusalsOk, "F2 the five refusals that sent him to Record, New customer send him to New vendor or New customer at the head of its list, and none names Record or a supplier: " + J(sayings));
      /* the sweep: every place, every sheet and the Approve list */
      const text = [];
      /* what a person can read: the page's text with its script and its style left out (the script holds the code's own words, supplier among them) */
      /* and the words of a purchase's own controls as they stand: its pills, its rows' moves, Needs you's cards and its sheets' titles */
      const lotWords = [];
      const take = () => { const c = d.body.cloneNode(true); c.querySelectorAll("script, style, template").forEach((n) => n.remove()); text.push(c.textContent.replace(/\s+/g, " "));
        for (const n of d.querySelectorAll('[data-act="lot.pill"], [data-act="need.lot"], #vSheet .amb-sheet__title, [data-rowof^="lot:"] [data-act="order.move"]')) lotWords.push(t(n)); };
      for (const place of ["needs", "orders", "customers", "vendors", "shop"]) {
        await go("nav." + place);
        for (const btn of [...d.querySelectorAll('.aparts[data-place="' + place + '"] button[data-part]')]) { btn.click(); await p.work.quiet(); take(); }
        if (place === "orders") for (const part of ["approve", "ledger", "payments"]) { w2(p, "#orders/" + part); await p.work.quiet(); take(); }
        take();
      }
      await go("nav.customers"); await go("part.customers.accounts"); await go("acct.open", "abcd-efgh"); take();
      await go("nav.vendors"); await go("vend.open", "a:SP2-LUM"); take(); await go("vend.log", "SP2-LUM"); take(); await go("vend.sheet-close");
      for (const slug of ["gift", "rewards", "offsets", "make-an-associate", "loan", "change-a-name-or-place", "place-on-the-map"]) { await openForm(p, slug, { user: "abcd-efgh" }); take(); await closeFormSheet(p); }
      await openForm(p, "stock-count"); take(); await closeFormSheet(p);
      for (const slug of ["printed-sizes", "desk-reminders"]) { await openForm(p, slug); take(); await closeFormSheet(p); }
      await go("nav.orders"); await go("part.orders.todo"); take();
      for (const rid of ["p070", "p071"]) {
        const lot = byAct(d, "order.open", "lot:" + rid); if (!lot) continue;
        lot.click(); await p.work.quiet(); take();
        const mv = byAct(d, "lot.pill", rid); if (mv) { mv.click(); await p.work.quiet(); take(); await go("vend.sheet-close"); }
        const ch = byAct(d, "lot.change", rid); if (ch) { ch.click(); await p.work.quiet(); take(); await go("vend.sheet-close"); }
      }
      w2(p, "#orders/approve"); await p.work.quiet(); take();
      const approve = [...d.querySelectorAll("#makerDrafts [data-maker-card]")].map(t);
      const all = text.join(" | ");
      const found = ["Paid the supplier", "Nothing arrived"].filter((w) => all.includes(w)).concat(/supplier/i.test(all) ? ["supplier"] : [], /(^|[^a-z])Record(?! the| payment| handover| \d| it| this| in| goods| \+)/.test(all.replace(/Record (the count|the change|handover|payment)/g, "")) ? ["Record as a place"] : []);
      ok(found.length === 0 && all.length > 20000 && all.includes("Payment made") && all.includes("Goods received"), "F3 across every place and part, the account and vendor pages, the forms' sheet with every form, Log a purchase, a purchase's card and its sheets, and the Approve list with a draft that says supplier and a payment and a receipt on a purchase (Payment made, Goods received), no screen says Paid the supplier, Nothing arrived, supplier in any case or Record as a place (" + all.length + " characters read): " + J([found, all.includes("Payment made"), all.includes("Goods received")]));
      ok(approve.length >= 3 && approve.some((x) => /Payment made/.test(x)) && approve.some((x) => /Goods received/.test(x)) && !approve.some((x) => /Paid the supplier|Nothing arrived|(^|[^a-z ])Received( |$)/.test(x)),
        "F4b Approve says a payment on a purchase Payment made and its receipt Goods received, the words of the card and the sheet, never Paid the supplier or Received alone: " + J(approve.map((x) => x.slice(0, 90))));
      ok(lotWords.includes("Goods received") && lotWords.includes("Money paid") && !lotWords.some((w) => w === "Received" || /^Received( |$)/.test(w)),
        "F4 a purchase's pills, rows, Needs you cards and sheets say Goods received or Money paid, never Received alone (" + lotWords.length + " read): " + J([...new Set(lotWords)].slice(0, 12)));
    } finally { p.w.close(); }
  });

  /* ---- G: the acts ---- */
  await guarded("G", async () => {
    const acts = docActs() || [];
    const wanted = ["acct.gift", "acct.rewards", "acct.offsets", "acct.associate", "acct.loan", "acct.rename", "acct.place", "need.count", "shop.sizes", "shop.reminders", "order.reopen", "lot.other", "part.shop.pricing", "record.form-back"];
    const gone = ["record.form", "part.record.entry", "part.record.customers", "part.record.pricing"];
    const p = await open(pageWork);
    try {
      await openForm(p, "gift", { user: "abcd-efgh" });
      const audit = actAudit(p.d), inSheet = [...formSheet(p.d).querySelectorAll("button, input, select")].length;
      ok(wanted.every((a) => acts.includes(a)) && gone.every((a) => !acts.includes(a)) && audit.missing.length === 0 && audit.clashes.length === 0 && inSheet > 20 && [...audit.acts].every((a) => acts.includes(a) || /\.cancel-retained$/.test(a)),
        "G the table of acts holds each new row and its sheet's close and no longer the menu's, and the audit of the page with the forms' sheet open finds a control with no act or a clash: " + J({ lacking: wanted.filter((a) => !acts.includes(a)), stale: gone.filter((a) => acts.includes(a)), missing: audit.missing.slice(0, 3), clashes: audit.clashes.slice(0, 3), unlisted: [...audit.acts].filter((a) => !acts.includes(a) && !/\.cancel-retained$/.test(a)).slice(0, 5) }));
    } finally { p.w.close(); }
  });
}
function w2(p, hash) { p.w.location.hash = hash; p.w.dispatchEvent(new p.w.Event("hashchange")); }
