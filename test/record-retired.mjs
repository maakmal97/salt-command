/* test/record-retired.mjs: RECORD RETIRED, EVERY FORM HAS A NEW HOME.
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
 *   E   a kept entry opens its form: the banner and the Soon card open the form of the entry in the forms' sheet with its card above it; an entry with no form of its own (a customer's %, a partner, an order's payment or join) opens the sheet's
 *       Unsent, which holds only its card, Resend and Discard, says what it is, shows its amount and offers no Update and send, and the sentences say the same; Resend posts the kept body unchanged; a purchase opens Log a purchase
 *   F   the words: Correct a row offers Change the figures, Record goods or cash moved and Cancel the order and no Payment, Receipt or Default; the five refusals that sent him to Record send him to New vendor or New customer; no screen
 *       says "supplier" in any case, "Paid the supplier", "Nothing arrived", "Received" alone on a purchase, or Record as a place; F6: the Desk's own four refusals on a
 *       row's money and movement, which named Record, name Change a row and the order's Change sheet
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
  /* the Loan form's Who lists associates and partners alone (catalog.loanParties); SP2-LUM stands as one here (test/vendor-fixtures.mjs lends), and neither it nor the account's code is first */
  j.catalog.loanParties = ["AX1-ZED", "SP2-LUM", ...(j.catalog.loanParties || []).filter((c) => c !== "AX1-ZED" && c !== "SP2-LUM")];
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
      const word = (p.d.querySelector('.aparts[data-place="shop"] button[data-part="pricing"] .amb-setting__name') || {}).textContent;
      await openForm(p, "printed-sizes"); const sizes = sheetNow(p); await closeFormSheet(p);
      await openForm(p, "desk-reminders"); const tips = sheetNow(p);
      ok(word === "Pricing" && strip.indexOf("pricing") === strip.indexOf("group") + 1 && sizes.forms === "printed-sizes" && sizes.title === "Printed sizes" && tips.forms === "desk-reminders" && tips.title === "Desk reminders",
        "A5 Settings has Pricing after Group orders, with Printed sizes and Desk reminders, each one row opening its form: " + J([word, strip, sizes, tips]));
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
      /* the forms' sheet draws an empty status line (p.msg, role status) in each form, and an empty one takes no room in its stack, as #oRecord's rule held before the sheet; a line with words is drawn */
      await wakeForms(d, p.work);
      const lines = [...d.querySelectorAll("#makerInputs section[data-form] p.msg")], emptyLines = lines.filter((m) => m.textContent === ""), told = lines.find((m) => m.textContent !== "");
      ok(emptyLines.length >= 8 && emptyLines.every((m) => p.w.getComputedStyle(m).display === "none") && !!told && told.textContent !== "" && p.w.getComputedStyle(told).display !== "none",
        "D4 an empty status line in a form of the forms' sheet takes no room, and a line with words is drawn (" + emptyLines.length + " empty of " + lines.length + "): " + J(emptyLines.slice(0, 3).map((m) => p.w.getComputedStyle(m).display)));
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
    /* a customer's % and Set back to 0, Make partner, an order's payment and These are one order have no form of their own. A kept entry of each was drawn
       nowhere (Record's menu drew it; the account and the order's card never did), so it had no Resend, Update and send or Discard and every later send on its route was refused as half sent. Each
       now opens the forms' sheet's Unsent, a form of no field, with the entry's card above it. The bodies are the ones the sends make, key for key (tier-set: Their % on the account; partner: Make partner; trip-pay
       and trip-join: an order of several books' payment and These are one order: tripPayBlock keeps {at, trip, date, amount, shares: [{rid, rm}]}); round 2 had trip-pay's as {trip, amount, split}, which the page's
       own guard refuses, so its Resend could not have been proved on it. */
    const NOFORM = { "tier-set": { code: "CX1-ZED", product: "salt", tier: 0.1, unit: "band" }, partner: { code: "CX1-ZED" },
      "trip-pay": { trip: "t1", date: "2026-10-09", amount: 100, shares: [{ rid: "s901", rm: 60 }, { rid: "s902", rm: 40 }] }, "trip-join": { date: "2026-10-09", rids: ["s901", "s902"] } };
    const cardOfKind = (p, k) => p.d.querySelector('#makerInputs section.unsent[data-key="' + k + '"]');
    const waysOf = (sec) => (sec ? [...sec.querySelectorAll("button")].map((b) => b.getAttribute("data-act")).filter((a) => /retained/.test(a)).join() : null);
    const seenNoForm = {};
    for (const [k, body] of Object.entries(NOFORM)) {
      const p2 = await open(pageWork, { retained: [entry(k, body)], bare: true });
      try {
        byAct(p2.d, "nav.needs").click(); await p2.work.quiet();
        const soon = byAct(p2.d, "need.unsent", "u:/all/maker/inputs/" + k); if (soon) { soon.click(); await p2.work.quiet(); }
        const a = [sheetNow(p2), !!cardOfKind(p2, k) && shownIn(cardOfKind(p2, k)), waysOf(cardOfKind(p2, k))];
        await closeFormSheet(p2);
        byAct(p2.d, "unsent.open").click(); await p2.work.quiet();
        const b = [sheetNow(p2), !!cardOfKind(p2, k) && shownIn(cardOfKind(p2, k)), waysOf(cardOfKind(p2, k))];
        seenNoForm[k] = { soon: !!soon, a, b, head: p2.d.querySelectorAll('#makerInputs .unsent-head[data-formof="unsent"]').length };
      } finally { p2.w.close(); }
    }
    const noFormBad = Object.entries(seenNoForm).filter(([, v]) => !(v.soon && v.head === 0 && [v.a, v.b].every(([sh, shown, ways]) => sh.open && sh.forms === "unsent" && sh.title === "Unsent" && shown && ways === "record.retained.open,record.retained.retry,record.retained.cancel")));
    ok(noFormBad.length === 0 && Object.keys(seenNoForm).length === 4, "E3 a kept Their %, partner, order payment and order join each has a card in the forms' sheet's Unsent, opened by the Soon card on Needs you and by the banner, with Resend and Discard (no Update and send, which holds nothing to update) and no Unsent head over it, the sheet being titled Unsent: " + J(noFormBad.length ? noFormBad : Object.keys(seenNoForm)));
    /* an entry kept after the forms were read (a send whose answer was lost, this session) is drawn when Unsent opens, not left to the next page load */
    const p4 = await open(pageWork, { bare: true });
    try {
      await wakeForms(p4.d, p4.work);
      const before = !!cardOfKind(p4, "partner");
      const [kk, vv] = entry("partner", NOFORM.partner); p4.w.localStorage.setItem(kk, vv); p4.w.__owner("unsentPaint()");
      byAct(p4.d, "unsent.open").click(); await p4.work.quiet();
      const first = [sheetNow(p4), !!cardOfKind(p4, "partner") && shownIn(cardOfKind(p4, "partner")), p4.d.querySelectorAll("#makerInputs section.unsent").length];
      await closeFormSheet(p4); byAct(p4.d, "unsent.open").click(); await p4.work.quiet();
      ok(!before && first[0].forms === "unsent" && first[0].open && first[1] && first[2] === 1 && p4.d.querySelectorAll("#makerInputs section.unsent").length === 1,
        "E3b an entry kept after the forms were read has its card when the banner opens Unsent, and opening it again draws the card once and not twice: " + J([before, first, p4.d.querySelectorAll("#makerInputs section.unsent").length]));
    } finally { p4.w.close(); }
    /* two kept entries of no form share the one Unsent: the banner opens that sheet with both cards, not Needs you */
    const p5 = await open(pageWork, { retained: [entry("tier-set", NOFORM["tier-set"]), entry("trip-join", NOFORM["trip-join"])], bare: true });
    try {
      byAct(p5.d, "unsent.open").click(); await p5.work.quiet();
      const cards = [...p5.d.querySelectorAll("#makerInputs section.unsent")].filter(shownIn).map((c) => c.getAttribute("data-key")).sort();
      ok(sheetNow(p5).forms === "unsent" && sheetNow(p5).open && J(cards) === J(["tier-set", "trip-join"]), "E3c two kept entries of no form are one home: the banner opens Unsent with both cards: " + J([sheetNow(p5), cards]));
    } finally { p5.w.close(); }
    /* Discard on each clears its entry, its card, the banner and the sheet (the last card gone, a sheet of no field has nothing to show), and sends nothing */
    const dropped = {};
    for (const [k, body] of Object.entries(NOFORM)) {
      const p6 = await open(pageWork, { retained: [entry(k, body)], bare: true });
      try {
        byAct(p6.d, "unsent.open").click(); await p6.work.quiet();
        const gone = byAct(cardOfKind(p6, k), "record.retained.cancel"); if (gone) { gone.click(); await settle(p6); }
        dropped[k] = [p6.w.localStorage.getItem(KEEP + k), !cardOfKind(p6, k), formSheetOpen(p6.d), p6.d.getElementById("unsentBar").hidden, p6.posts.length];
      } finally { p6.w.close(); }
    }
    ok(Object.values(dropped).every((x) => x[0] === null && x[1] && !x[2] && x[3] && x[4] === 0) && Object.keys(dropped).length === 4, "E3d Discard clears a kept Their %, partner, payment or join, its card and the banner, shuts the sheet that has nothing left to show, and sends nothing: " + J(dropped));
    /* the dead end: while a Their % is kept, a fresh Their % posts nothing and the account says it is half sent; once Discard clears it, the same tap posts */
    const pct = (j) => catalogue({ ...j, catalog: { ...j.catalog, products: [{ product: "salt", drift: true, saleReady: true, driftMin: -100, driftMax: 100, driftUnit: "band" }], driftCustomers: ["CX1-ZED"], partners: [], partnerWaiting: [],
      driftCards: [{ code: "CX1-ZED", product: "salt", held: true, value: -0.1, current: -0.1, suggest: -0.15, why: "good record" }] } });
    const pctExtra = (route) => route === "/all/maker/customer-of/CX1-ZED" ? { ok: true, reading: { customer: true, code: "CX1-ZED", rates: [{ rate: 120 }], unitNow: 110, highest: 120, cadence: { every: 9, orders: 4 }, dueIn: 2, loyal: { units: 7, every: 20, paused: false }, cost: 56, held: -0.1, suggest: { pct: -0.15, why: "good record" } } }
      : /^\/all\/maker\/drift-preview\//.test(route) ? { ok: true, preview: { code: "CX1-ZED", held: -0.1, pct: -0.1, rows: [{ q: 1, now: 110, at: 100, floor: 60, usual: true }] } } : extra(route);
    const free = async (discard) => {
      const p7 = await open(pageWork, { retained: [entry("tier-set", { code: "CX1-ZED", product: "salt", tier: 0.1, unit: "band", at: "2026-10-09T05:00:00.000Z" })], bare: true, inputsAnswer: pct, extra: pctExtra });
      try {
        if (discard) { byAct(p7.d, "unsent.open").click(); await p7.work.quiet(); const g = byAct(cardOfKind(p7, "tier-set"), "record.retained.cancel"); if (g) { g.click(); await settle(p7); } }
        byAct(p7.d, "nav.customers").click(); await p7.work.quiet(); byAct(p7.d, "part.customers.accounts").click(); await p7.work.quiet();
        byAct(p7.d, "acct.open", "abcd-efgh").click(); await settle(p7);
        p7.posts.length = 0;
        const clear = byAct(p7.d.getElementById("aopen"), "acct.pct.clear", "CX1-ZED"); if (clear) { clear.click(); await settle(p7); }
        const say = t(p7.d.querySelector("#aopen .apct__answer"));
        return [!!clear, posted(p7, "/all/maker/inputs/tier-set").length, /half sent/.test(say), say];
      } finally { p7.w.close(); }
    };
    const stuck = await free(false), freed = await free(true);
    ok(stuck[0] && stuck[1] === 0 && stuck[2] && freed[0] && freed[1] === 1 && !freed[2], "E3e while a Their % is kept a fresh one posts nothing and says it is half sent, and once its card's Discard has cleared it the same tap posts one tier-set: " + J([stuck, freed]));
    /* the words say what each is and what its card offers. An entry of no form holds nothing to update, so the banner's sentence and the Soon card's (read from 960px, in the
       card beside the list) say send it again or discard it and never update it; each is named for what it is (an order's payment and join were each called Entry before this round) and an order's payment shows its amount. */
    const wideOn = (w) => { w.matchMedia = (q) => ({ matches: /min-width:\s*960px/.test(q) && !/max-width/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {} }); };
    const WORD = { "tier-set": "price setting", partner: "partner", "trip-pay": "order payment", "trip-join": "order join" };
    const said = {};
    for (const [k, body] of Object.entries(NOFORM)) {
      const p8 = await open(pageWork, { retained: [entry(k, body)], bare: true, before: wideOn });
      try {
        const banner = p8.d.getElementById("unsentBar").querySelector(".amb-notice__title").nextSibling.textContent;
        byAct(p8.d, "nav.needs").click(); await p8.work.quiet();
        const soon = byAct(p8.d, "need.open", "u:/all/maker/inputs/" + k); if (soon) { soon.click(); await p8.work.quiet(); }
        const why = t(p8.d.querySelector("#nopen .npane__why"));
        byAct(p8.d, "unsent.open").click(); await p8.work.quiet();
        const card = cardOfKind(p8, k);
        said[k] = { banner, why, kind: t(card && card.querySelector(".amb-task__kind")), tap: card && card.querySelector(".need-tap").getAttribute("aria-label"), fig: t(card && card.querySelector(".nfig")) };
      } finally { p8.w.close(); }
    }
    const sentence = (k) => new RegExp("^An? " + WORD[k] + " you sent on 09 Oct 2026, 13:00 was not confirmed[.] Open it to send it again or discard it[.]$");
    const wordsBad = Object.entries(said).filter(([k, v]) => !(sentence(k).test(v.banner) && sentence(k).test(v.why) && v.kind.toLowerCase().startsWith(WORD[k]) && v.tap.startsWith("Unsent " + WORD[k]) && (k === "trip-pay" ? /100/.test(v.fig) : v.fig === "")));
    ok(wordsBad.length === 0 && Object.keys(said).length === 4, "E3f a kept Their %, partner, order payment and order join are named for what they are on their card, the banner's sentence and the Soon card's say send it again or discard it and never update it, and an order's payment shows its amount: " + J(wordsBad.length ? wordsBad : Object.keys(said)));
    /* several: the banner says update only when one of them can be updated (a loan's form can, an entry of no form cannot) */
    const bannerOf = async (retained) => { const pb = await open(pageWork, { retained, bare: true }); try { return pb.d.getElementById("unsentBar").querySelector(".amb-notice__title").nextSibling.textContent; } finally { pb.w.close(); } };
    const noneToUpdate = await bannerOf([entry("tier-set", NOFORM["tier-set"]), entry("trip-join", NOFORM["trip-join"])]), someToUpdate = await bannerOf([entry("tier-set", NOFORM["tier-set"]), entry("loan", kinds.loan[1])]);
    ok(noneToUpdate === "They were sent from this phone and not confirmed. Open them to send them again or discard them." && someToUpdate === "They were sent from this phone and not confirmed. Open them to send them again, update them or discard them.",
      "E3g the banner over several kept entries says update them only when one of them has something to update: " + J([noneToUpdate, someToUpdate]));
    /* Resend on the card of an entry of no form posts the entry as it was kept, once (a lost answer is sent again, never rebuilt, so the Desk reads one send), clears it, its card and the banner, and shuts the sheet */
    const resent = {};
    for (const [k, body] of Object.entries(NOFORM)) {
      const p9 = await open(pageWork, { retained: [entry(k, body)], bare: true });
      try {
        const kept = JSON.parse(p9.w.localStorage.getItem(KEEP + k)).body;
        byAct(p9.d, "unsent.open").click(); await p9.work.quiet();
        const send = byAct(cardOfKind(p9, k), "record.retained.retry"); p9.posts.length = 0;
        if (send) { send.click(); await settle(p9); }
        const sent = p9.posts.filter((x) => x.route === "/all/maker/inputs/" + k);
        resent[k] = [sent.length, J(sent[0] && sent[0].body) === J(kept), p9.w.localStorage.getItem(KEEP + k), !cardOfKind(p9, k), formSheetOpen(p9.d), p9.d.getElementById("unsentBar").hidden];
      } finally { p9.w.close(); }
    }
    ok(Object.keys(resent).length === 4 && Object.values(resent).every((x) => J(x) === J([1, true, null, true, false, true])), "E3h Resend on a kept Their %, partner, order payment and order join posts the kept body unchanged, once, then clears the entry, its card and the banner and shuts the sheet: " + J(resent));
    /* the last card gone shuts the sheet, and focus goes back to the banner's Open: drawn again when an entry was kept while the sheet was up, and else the place's head (the banner has nothing left to say) */
    const focusSeen = {};
    const p10 = await open(pageWork, { retained: [entry("tier-set", NOFORM["tier-set"])], bare: true });
    try {
      const op = byAct(p10.d, "unsent.open"); op.focus(); op.click(); await p10.work.quiet();
      const discard = byAct(cardOfKind(p10, "tier-set"), "record.retained.cancel"); if (discard) { discard.click(); await settle(p10); }
      const head = p10.d.querySelector("#mHome > .amb-lead") || p10.d.querySelector("#mHome > .amb-lede") || p10.d.querySelector("#mHome > .amb-head") || p10.d.querySelector("#mHome > .amb-hero");   /* the place's head, as the banner stands under it: its lead line first */
      focusSeen.head = [!!head, p10.d.activeElement === head, !formSheetOpen(p10.d), p10.d.getElementById("unsentBar").hidden];
      const at = p10.d.activeElement; focusSeen.at = [head && head.tagName + "." + head.className, at && at.tagName + "." + at.className + "#" + at.id];   /* what was meant and what holds it, for a red run */
    } finally { p10.w.close(); }
    const p11 = await open(pageWork, { retained: [entry("tier-set", NOFORM["tier-set"])], bare: true });
    try {
      const op = byAct(p11.d, "unsent.open"); op.focus(); op.click(); await p11.work.quiet();
      const [lk, lv] = entry("loan", kinds.loan[1]); p11.w.localStorage.setItem(lk, lv); p11.w.__owner("unsentPaint()");   /* an entry kept while the sheet is up: the banner is drawn again, its Open a new button */
      const discard = byAct(cardOfKind(p11, "tier-set"), "record.retained.cancel"); if (discard) { discard.click(); await settle(p11); }
      const now = byAct(p11.d, "unsent.open");
      focusSeen.banner = [!!now, !op.isConnected, now !== op, p11.d.activeElement === now, !formSheetOpen(p11.d), !p11.d.getElementById("unsentBar").hidden];
    } finally { p11.w.close(); }
    ok(J(focusSeen.head) === J([true, true, true, true]) && J(focusSeen.banner) === J([true, true, true, true, true, true]),
      "E3i the last card gone (Resend or Discard) shuts the sheet and gives focus back to where the opener is now: the rebuilt banner's Open while the banner stands, else the place's head: " + J(focusSeen));
    /* the one figure on a kept entry's card is amount: an entry's total (a sale) or an order's payment's amount. A loan's amount is units when the loan is of goods, and a
       repayment's may be too, so a loan or a repayment draws no figure, and a loan of 5 units never reads as 5. */
    const FIG = { "loan of goods": ["loan", { form: "salt", direction: "in", code: "CX1-ZED", date: "2026-10-01", amount: 5 }], "loan of cash": ["loan", { form: "cash", direction: "in", code: "CX1-ZED", date: "2026-10-01", amount: 500 }],
      repayment: ["repay", { loan: "loan-1", date: "2026-10-04", amount: 3 }], sale: ["sale", { product: "salt", party: "CX2-ZED", date: "2026-10-01", qty: 5, total: 58 }], "order payment": ["trip-pay", NOFORM["trip-pay"]] };
    const figs = {};
    for (const [name, [k, body]] of Object.entries(FIG)) {
      const p12 = await open(pageWork, { retained: [entry(k, body)], bare: true });
      try {
        byAct(p12.d, "unsent.open").click(); await p12.work.quiet();
        const card = cardOfKind(p12, k);
        figs[name] = [!!card && shownIn(card), t(card && card.querySelector(".nfig"))];
      } finally { p12.w.close(); }
    }
    const figBad = Object.entries(figs).filter(([name, [shown, fig]]) => !(shown && (name === "sale" ? /58/.test(fig) : name === "order payment" ? /100/.test(fig) : fig === "")));
    ok(figBad.length === 0 && Object.keys(figs).length === 5, "E3j a kept sale shows its total and an order's payment its amount, and a kept loan (of goods or of cash) or repayment, whose amount may be units, shows no figure, so units never read as RM: " + J(figBad.length ? figBad : figs));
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
      /* Details, the Worker's own words, no longer names Salt Admin > Add ID, a place that is New customer or New vendor now */
      const refusalsOk = sayings.every(([route, said]) => !/Record|supplier|Salt Admin|Add ID/i.test(said) && /with New customer or New vendor first/.test(said) && (route === "vendors" ? /New vendor, at the head of Vendors/.test(said) && /vendor/.test(said) : /New customer, at the head of Customers/.test(said)));
      ok(refusalsOk, "F2 the five refusals that sent him to Record, New customer send him to New vendor or New customer at the head of its list, none names Record, a supplier or Salt Admin > Add ID, and Details says New customer or New vendor: " + J(sayings));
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
      const found = ["Paid the supplier", "Nothing arrived"].filter((w) => all.includes(w)).concat(/supplier/i.test(all) ? ["supplier"] : [], /(^|[^a-z])Record(?! the| payment| handover| \d| it| this| in| goods| units out| \+)/.test(all.replace(/Record (the count|the change|handover|payment)/g, "")) ? ["Record as a place"] : []);
      ok(found.length === 0 && all.length > 20000 && all.includes("Payment made") && all.includes("Goods received"), "F3 across every place and part, the account and vendor pages, the forms' sheet with every form, Log a purchase, a purchase's card and its sheets, and the Approve list with a draft that says supplier and a payment and a receipt on a purchase (Payment made, Goods received), no screen says Paid the supplier, Nothing arrived, supplier in any case or Record as a place (" + all.length + " characters read): " + J([found, all.includes("Payment made"), all.includes("Goods received")]));
      ok(approve.length >= 3 && approve.some((x) => /Payment made/.test(x)) && approve.some((x) => /Goods received/.test(x)) && !approve.some((x) => /Paid the supplier|Nothing arrived|(^|[^a-z ])Received( |$)/.test(x)),
        "F4b Approve says a payment on a purchase Payment made and its receipt Goods received, the words of the card and the sheet, never Paid the supplier or Received alone: " + J(approve.map((x) => x.slice(0, 90))));
      ok(lotWords.includes("Goods received") && lotWords.includes("Money paid") && !lotWords.some((w) => w === "Received" || /^Received( |$)/.test(w)),
        "F4 a purchase's pills, rows, Needs you cards and sheets say Goods received or Money paid, never Received alone (" + lotWords.length + " read): " + J([...new Set(lotWords)].slice(0, 12)));
      /* THE TABLE IS THE ONE PLACE. Every word of WORD is read by the page (WORD.<key>) and stands as its own quoted literal nowhere else, an object key (the Desk's own word for a lot) apart, so a card, a sheet and Approve cannot say one act two ways;
         the refusal that sent him to a purchase says Log a purchase, the table's word */
      const table = (/var WORD=\{([\s\S]*?)\};/.exec(OWNER_JS) || [, ""])[1], rest = OWNER_JS.replace(table, "");
      const entries = [...table.matchAll(/([A-Za-z]+):'([^']+)'/g)].map((m) => [m[1], m[2]]);
      const unread = entries.filter(([k]) => !new RegExp("WORD[.]" + k + "\\b").test(rest)).map(([k]) => k);
      const stray = entries.filter(([, w]) => new RegExp("'" + w.replace(/[^A-Za-z0-9 ]/g, "[$&]") + "'(?!\\s*:)").test(rest)).map(([, w]) => w);
      ok(entries.length >= 14 && unread.length === 0 && stray.length === 0 && !/Record a purchase first/.test(OWNER_JS) && /Log a purchase first\./.test(OWNER_JS),
        "F5 every word of the word table is read by the page and stands as its own quoted literal nowhere else, and the refusal that wants a cost says Log a purchase first (" + entries.length + " words): " + J({ unread, stray }));
    } finally { p.w.close(); }
  });

  /* the Desk's own refusals on a row's paid and moved figures still sent him to Record, which this version retires; Details
     shows them word for word. Each is drawn from the Desk's road itself (src/maker-inputs.js makerLedgerAmendment) on an invented sale and lot: a lot's cash lowered with no figure it was read
     with, a movement naming its figures in another shape, a movement on a row that moved since it was read, and a Correction setting what is settled */
  await guarded("F6", async () => {
    const { makerLedgerAmendment } = await import("../src/maker-inputs.js");
    const book = { sales: [{ rid: "s95", customer: "CX9-ZED", product: "salt", date: "2026-11-20", qty: 2, total: 200, cash: 50, deliveredQty: 1, handover: "collected", delivery: 0 }],
      purchases: [{ rid: "p96", supplier: "SX9-ZED", product: "salt", date: "2026-11-20", qty: 4, total: 200, cash: 100, status: "partial", receivedQty: 2, receivedOn: "2026-11-21" }],
      contacts: [], customerRefunds: [], version: "book@1", pricing: null,
      state: { roster: ["CX9-ZED", "SX9-ZED"], PRODUCTS: { salt: {} }, PROD_ORDER: ["salt"], OPEN: { v: "v1585", at: "2026-12-01T01:00:00.000Z", count: 0, byKey: {} } } };
    let n = 0;
    const said = (rid, kind, more) => (makerLedgerAmendment({ at: "2026-12-05T04:00:" + String(n++).padStart(2, "0") + ".000Z", rid, kind, date: "2026-12-05", ...more }, book).error || "drafted");
    const got = { lower: said("p96", "Correction", { fields: { cash: 50 } }), shape: said("s95", "Fulfilment", { cash: 20, movedUnits: 0, expect: { cash: 50 } }),
      moved: said("s95", "Fulfilment", { cash: 20, movedUnits: 0, expect: { cash: 30, movedUnits: 1 } }), settled: said("s95", "Correction", { fields: { settledRM: 30 } }) };
    ok(/^A lot's cash paid is lowered with Cash paid on Change a row \(Other fields, on the order's Change sheet\)/.test(got.lower) && /^A movement from Change a row names the paid and moved figures/.test(got.shape)
      && /^This row moved since Change a row read it \(paid 50\.00/.test(got.moved) && /^Paid, settled and handed over figures change on the order's Change sheet or Change a row: .*with Cash paid on Change a row\.$/.test(got.settled)
      && Object.values(got).every((s) => !/\bRecord\b/.test(s)),
    "F6 the Desk's four refusals on a row's money and movement name Change a row and the order's Change sheet, never Record: a lot's cash lowered with no figure read, a movement's figures in another shape, a row moved since it was read, a settled figure set: " + J(got));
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
