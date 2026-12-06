/* test/admin-tiles.mjs: THE FEW, FIXED CHOICES OF A FORM ARE OPTION TILES (Phase 4a of the Salt Admin redesign, 12 Oct 2026; docs/STATEMENTS.md "Record's forms").
 *
 * Where a Record form once asked for a book, a direction, a handover, a kind, a role, a level or a length of time in a <select>, it asks in the system's Option
 * tiles (stmt/owner.js, makerTiles): a fieldset whose legend is the field's label and a real radio in each tile, so the group is one tab stop, the arrows move the
 * choice and a tile is 44px. A party, a row or a loan, a list as long as the book, stays a select. What a form sends is the value it always sent. What is proved
 * here, each check red under its own mutation (test/admin-tiles.mutations.json, run with tools/section.mjs):
 *   1  the groups: which choices are tiles, in which form, offering which values, with which chosen, each radio carrying the select's act keyed by its value
 *   2  a tile is the control: the radio is the recipe's own (it covers its tile, the face is 44px high), one choice at a time, none disabled, none out of the tab order
 *   3  a tap moves the choice and a group drawn again keeps it while it is offered; a group in a shut form (a supplier's level) shuts every tile
 *   4  each tile, tapped and sent through the form's own button, puts the value its select did into the body of the request the form always sent
 * Drawn by the maker harness (test/maker-act.mjs), whose inputsAnswer says what Record's forms are told. */
import { richOwnerPage, byAct, tile, tileGroup, tileValue, tileValues, wakeForms } from "./maker-act.mjs";
import { landingPage } from "../stmt/page.js";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* what Record's forms are told, widened so every kind of choice is on offer: a row of each direction, a correction of each kind of value, a second associate */
function told(j) {
  j.catalog.rows = [{ rid: "row-1", party: "CX1-ZED", product: "salt", date: "2026-09-01", qty: 2, total: 200, direction: "SELL" },
    { rid: "row-2", party: "SX1-ZED", product: "oil", date: "2026-09-02", qty: 3, total: 90, direction: "BUY" }];
  j.catalog.correctionFields = [{ field: "qty", kind: "number", required: true }, { field: "unpriced", kind: "boolean", required: true },
    { field: "stream", kind: "stream", required: false }, { field: "handover", kind: "handover", required: false },
    { field: "product", kind: "product", required: true }, { field: "party", kind: "code", required: true }];
  j.catalog.appointmentKinds = [{ kind: "reseller", stream: "R2" }, { kind: "referral", stream: "R3" }];
  j.catalog.appointmentCustomers = ["CX1-ZED", "CX2-ZED"];
  j.catalog.associates = [{ code: "CA1-ZED", resaleReady: true }];
  j.catalog.tips = [{ id: "dup:tip1", title: "A tip", hush: null }];
  return j;
}

/* the groups the page draws: legend, act, and the values offered in order, with the one chosen ("" first when it is the empty value, none when none is) */
const GROUPS = [
  ["Stock count", "Book", "record.count.book", ["salt", "oil"], "salt"],
  ["Sale or purchase", "Type", "record.trade.direction", ["sale", "purchase"], "purchase"],   /* 03 Nov 2026: with no row chosen the form records a purchase (Record records no new sale) */
  ["Sale or purchase", "Book", "record.trade.book", ["salt", "oil"], "salt"],
  ["Sale or purchase", "Handover", "record.trade.handover", ["", "collected", "delivered"], ""],
  ["Sale or purchase", "Associate", "record.trade.stream", ["", "R2", "R3"], ""],
  ["Loan", "Loan of", "record.loan.form", ["salt", "cash"], "salt"],
  ["Loan", "Direction", "record.loan.direction", ["in", "out"], "in"],
  ["Loan", "Book", "record.loan.book", ["salt", "oil"], "salt"],
  ["Gift", "Book", "record.gift.book", ["salt", "oil"], "salt"],
  ["Gift", "Handover", "record.gift.handover", ["", "collected", "delivered"], ""],
  ["Correct a row", "What to do", "record.amend.kind", ["Correction", "Fulfilment", "Cancellation"], "Correction"],
  ["New customer", "Role", "record.add-id.role", ["customer", "supplier", "reseller", "referral", "downstream", "bucket"], "customer"],
  ["Make an associate", "As", "record.appoint.role", ["reseller", "referral"], null],
  ["Printed sizes", "Book", "record.house.book", ["salt"], "salt"],
  ["Desk reminders", "Hide for", "record.tip.for", ["7", "30", ""], "7"]
];

/* a form's own button tapped: the body of the one request it sent to the route, or null when it sent none or more than one */
async function sends(p, route, section, act) {
  const before = p.posts.filter((x) => x.route === route).length;
  byAct(section, act).click(); await p.work.quiet();
  const all = p.posts.filter((x) => x.route === route);
  return all.length === before + 1 ? all.at(-1).body : null;
}

export async function run({ ok, pageWork }) {
  const open = async () => {
    const p = await richOwnerPage({ pageWork, inputsAnswer: told });
    await p.work.quiet();
    p.tap = async (act, key) => { const c = byAct(p.d, act, key); if (c) c.click(); await p.work.quiet(); return !!c; };
    p.form = (name) => [...p.d.querySelectorAll("#makerInputs section.maker-input")].find((s) => s.querySelector("h3").textContent === name) || null;
    p.type = (control, value) => { control.value = value; control.dispatchEvent(new p.w.Event("input", { bubbles: true })); control.dispatchEvent(new p.w.Event("change", { bubbles: true })); };
    p.post = (route) => (p.posts.filter((x) => x.route === route).at(-1) || {}).body;
    /* 06 Dec 2026, Vendors part 8: Record is retired; the forms are drawn on the first home that opens one, so New customer's row wakes them and each form is read where it stands */ await wakeForms(p.d, p.work);
    return p;
  };

  /* 1. THE GROUPS */
  let p = await open();
  try {
    const bad = [];
    /* 27 Oct 2026 (Record's forms as settings rows): a choice of two or three plain words is a Segment in its row (role radiogroup, a button for each option), the rest stay fieldsets of tiles */
    /* 16 Nov 2026, the move to Ambient (place I): a Segment is Ambient's (a group of buttons pressed), a Choice is Ambient's fieldset.amb-options of real radios */
    const found = [...p.d.querySelectorAll("#makerInputs fieldset.maker-tiles, #makerInputs .amb-segment.mseg")];
    for (const [form, label, act, values, chosen] of GROUPS) {
      const section = p.form(form), group = section && tileGroup(section, label);
      if (!group) { bad.push(form + " / " + label + " (no group)"); continue; }
      const seg = group.matches(".mseg"), radios = [...group.querySelectorAll(seg ? "button.amb-segment__opt" : "input")];
      const got = seg ? [radios.map((r) => r.getAttribute("data-value")), (radios.find((r) => r.getAttribute("aria-pressed") === "true") || { getAttribute: () => null }).getAttribute("data-value")]
        : [radios.map((r) => r.value), (radios.find((r) => r.checked) || { value: null }).value];
      const keys = radios.map((r) => r.getAttribute("data-key"));
      if (!(same(got, [values, chosen]) && radios.every((r) => (seg ? r.tagName === "BUTTON" && !r.hasAttribute("role") : r.type === "radio") && r.getAttribute("data-act") === act) && new Set(keys).size === keys.length
        && (seg ? group.getAttribute("role") === "group" && !!group.getAttribute("aria-labelledby") : group.tagName === "FIELDSET" && !!group.querySelector("legend")) && group.closest("section") === section))
        bad.push(form + " / " + label + " " + JSON.stringify(got));
    }
    ok(bad.length === 0 && found.length === GROUPS.length,
      "each of the " + GROUPS.length + " few, fixed choices of the forms is a group of tiles in its own form, offering its values in order with the one a select began on chosen (none for the appointment's role), "
        + "and no other group is drawn: " + JSON.stringify(bad) + " " + found.length);
    /* 18 Nov 2026 (his word: a smooth slider in steps of 5, never the long list): the starting % is no group of tiles but a switch and a slider, each keyed by its book */
    const nc = p.form("New customer"), startOn = nc.querySelectorAll('input.amb-switch[data-act="record.add-id.drift-on"]'), startPct = nc.querySelectorAll('input.amb-slider__input[data-act="record.add-id.drift"]');
    ok(startOn.length === 1 && startPct.length === 1 && startOn[0].getAttribute("data-key") === "salt" && startPct[0].getAttribute("data-key") === "salt" && startPct[0].type === "range",
      "a new customer's starting % is a switch and a slider drawn once for each book, each keyed by the book: " + [...startOn, ...startPct].map((r) => r.getAttribute("data-key")).join());
    const parties = ["record.trade.associate", "record.trade.end-customer", "record.loan.party", "record.gift.party", "record.repay.loan", "record.amend.row",
      "record.amend.field", "record.revive.row", "record.add-id.parent", "record.appoint.customer", "record.amend-id.party", "record.place.party", "record.tip.tip"];
    const stay = parties.filter((act) => { const c = byAct(p.d, act); return !c || c.tagName !== "SELECT"; });
    ok(stay.length === 0, "a party, a row, a loan, a field or a reminder, a list as long as the book, stays a select: " + JSON.stringify(stay));
    /* 27 Oct 2026: the sale's Who is the exception, typed over a datalist of the book's codes (admin-record-sale-edit.mjs holds its list) */
    const who = byAct(p.d, "record.trade.party");
    ok(!!who && who.tagName === "INPUT" && who.type === "text" && !!who.getAttribute("list"), "the sale's Who is a typed field over a datalist, not a select: " + (who && who.tagName));
    const legends = found.filter((g) => g.tagName === "FIELDSET").map((g) => g.querySelector("legend")).filter(Boolean);
    const sets = found.filter((g) => g.tagName === "FIELDSET");
    ok(legends.length === sets.length && legends.every((l) => l.classList.contains("amb-field__label") && l.textContent.length > 0)
      && sets.every((g) => g.classList.contains("amb-options")),
    "each group is Ambient's Choice fieldset, named by a legend in the field's own label style");
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* 2. A TILE IS THE CONTROL */
  p = await open();
  try {
    const radios = [...p.d.querySelectorAll("#makerInputs fieldset.maker-tiles input")];
    /* 27 Oct 2026 (Record's forms as settings rows): the Segments' buttons are tiles too, so the count of tiles on offer adds them */
    const segButtons = p.d.querySelectorAll("#makerInputs .amb-segment.mseg button.amb-segment__opt").length;
    const names = new Map();
    for (const r of radios) { const g = r.closest("fieldset"); names.set(r.name, new Set([...(names.get(r.name) || []), g])); }
    ok(radios.length + segButtons > 30 && [...names.values()].every((gs) => gs.size === 1) && radios.every((r) => !!r.name && /^tiles[0-9]+$/.test(r.name)),
      "every group is one radio group of its own, so it is one tab stop and the arrows move the choice: " + radios.length + " tiles in " + names.size + " groups");
    ok(radios.every((r) => !r.disabled && r.getAttribute("tabindex") === null && r.closest("label.amb-option") && r.classList.contains("amb-vh") && r.nextElementSibling.classList.contains("amb-option__mark")
      && (r.closest("label").querySelector(".amb-option__title") || { textContent: "" }).textContent.length > 0),
    "each tile is a real radio in the Choice's own label, then its mark and its title (its words, or for a book its chip), in the tab order and not disabled");
    /* 25 Oct 2026 (Record redesign P3): on Salt Admin a book's tile is its typed Product tag (his decision of 22 Oct 2026, Needs you first), never the drawn mark */
    const books = radios.filter((r) => r.closest("label").querySelector(".amb-option__title > .amb-chip"));
    const BOOKN = ["salt", "oil", "candy", "rice", "gas"];
    ok(books.length >= 8 && books.every((r) => { const title = r.closest("label").querySelector(".amb-option__title"), chip = title.querySelector(".amb-chip");
      return !title.querySelector("svg.psym") && new RegExp("\\bamb-kind-" + (BOOKN.indexOf(r.value) + 1) + "\\b").test(chip.className) && !!chip.querySelector(".amb-chip__dot")
        && chip.textContent.trim() === r.value.charAt(0).toUpperCase() + r.value.slice(1) && title.textContent.trim() === chip.textContent.trim(); }),
    "a book's tile is its chip alone, the dot in the book's hue and its name in ink, no drawn mark (" + books.length + " tiles)");
    const markSets = new Set(books.map((r) => r.closest("fieldset")));
    ok([...markSets].every((g) => g.classList.contains("amb-options")) && radios.filter((r) => r.closest("label").querySelector(".amb-chip")).every((r) => !!r.closest("label").querySelector(".amb-option__title > .amb-chip")),
    "a group of books is Ambient's Choice, the chip the title of each, and only books carry one: " + markSets.size + " groups");
    /* Their % left Record on 26 Oct 2026 (a stepper on the account card), and Add ID's typed % left on 18 Nov 2026 (a slider, his word): Record draws no typed %, and the
       number fields keep the decimal pad */
    const driftField = byAct(p.d, "record.add-id.drift-value"), startRange = byAct(p.d, "record.add-id.drift", "salt");
    ok(!p.d.querySelector('[data-act^="record.drift"]') && !driftField && !!startRange && startRange.min === "-30" && startRange.max === "30"
      && [...p.d.querySelectorAll("#makerInputs input[type=number]")].filter((f) => f.min === "0").every((f) => f.getAttribute("inputmode") === "decimal"),
      "Record draws no Their % form and no typed starting %, the starting % a slider over the book's own ends (-30 to +30 here); the number fields keep the decimal pad");
    const css = [...p.d.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    ok(/\.amb-option \{[^}]*min-height: 64px/.test(css) && /--amb-tap: 44px/.test(css) && !/\.adm \.maker-marks|\.adm \.maker-tiles/.test(css),
    "Ambient makes a tile 64px high with the radio over its whole tile, so a tile is 44px in both dimensions and the tile is the hit area; the page adds no rule of its own to a group");
    const group = tileGroup(p.form("Sale or purchase"), "Handover");
    tile(p.form("Sale or purchase"), "Handover", "collected");
    /* 27 Oct 2026 (Record's forms as settings rows): the handover is a Segment, its chosen option the button that is aria-checked */
    const checked = () => [...group.querySelectorAll("button.amb-segment__opt")].filter((r) => r.getAttribute("aria-pressed") === "true").map((r) => r.getAttribute("data-value"));
    const one = checked();
    tile(p.form("Sale or purchase"), "Handover", "delivered");
    ok(same(one, ["collected"]) && same(checked(), ["delivered"]) && group.value === "delivered",
      "one tile is chosen at a time, and the group answers .value as the select did: " + group.value);
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* 3. A TAP, A GROUP DRAWN AGAIN, A SHUT GROUP */
  p = await open();
  try {
    const trade = p.form("Sale or purchase");
    tile(trade, "Handover", "delivered"); tile(trade, "Book", "oil");
    let heard = 0;
    const direction = tileGroup(trade, "Type");
    direction.addEventListener("change", () => { heard++; });
    tile(trade, "Type", "purchase");
    ok(heard === 1 && direction.value === "purchase" && tileValue(trade, "Book") === "oil" && tileValue(trade, "Handover") === "delivered",
      "a tap tells the group's listeners once, and the other groups of the form keep their choice when the direction changes the books on offer: " + heard);
    const books = tileGroup(trade, "Book");
    const before = [...books.querySelectorAll("input")].map((r) => r.name).join();
    books.fill([{ value: "salt", label: "salt" }, { value: "oil", label: "oil" }]);
    const after = [...books.querySelectorAll("input")].map((r) => r.name).join();
    ok(books.value === "oil" && before === after && [...books.querySelectorAll("input")].filter((r) => r.checked).length === 1,
      "a group drawn again keeps its choice while it is still offered and its radio group's name: " + books.value);
    books.fill([{ value: "candy", label: "candy" }, { value: "rice", label: "rice" }]);
    ok(books.value === "candy", "and falls to its first tile when it is not: " + books.value);
    const role = (v) => tile(p.form("New customer"), "Role", v);
    const nc = p.form("New customer"), startOn = byAct(nc, "record.add-id.drift-on", "salt"), startPct = byAct(nc, "record.add-id.drift", "salt");
    startOn.checked = true; startOn.dispatchEvent(new p.w.Event("change", { bubbles: true }));
    role("supplier");
    const shut = [startOn.disabled, startPct.disabled];
    role("customer");
    ok(same(shut, [true, true]) && !startOn.disabled && !startPct.disabled, "a supplier has no starting %, so its switch and slider are shut, and open again for a customer: " + shut.join());
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  /* 4. EACH TILE SENDS WHAT ITS SELECT DID */
  p = await open();
  try {
    const failed = [];
    const check = (name, body, want) => {
      const mismatch = Object.keys(want).filter((k) => !same(body && body[k], want[k]));
      if (!body || mismatch.length) failed.push(name + " " + JSON.stringify({ body, mismatch }));
    };
    const send = (route, section, act) => sends(p, route, section, act);
    /* the stock count: the book */
    const count = p.form("Stock count");
    p.type(byAct(count, "record.count.date"), "2026-10-01"); p.type(byAct(count, "record.count.units"), "4");
    for (const book of tileValues(count, "Book")) {
      tile(count, "Book", book);
      check("count " + book, await send("/all/maker/inputs/stock-count", count, "record.count.send"), { product: book, date: "2026-10-01", qty: 4 });
    }
    /* a sale or purchase: the direction names the route and the key of the carriage, the book and the handover are the body's */
    const trade = p.form("Sale or purchase");
    p.type(byAct(trade, "record.trade.party"), "CX1-ZED");   /* 27 Oct 2026: Who is typed, no longer a select that began on the first code */
    /* 05 Dec 2026, Vendors part 6: a new purchase is the Log a purchase sheet. Record's pill (its act kept) opens it for the vendor typed under Who, and the sheet's own tiles and fields send the body (its sent state
       replaces its fields, so each send opens the sheet afresh). A sale's type still sends nothing from Record. */
    /* 06 Dec 2026, Vendors part 8: Record is retired, so the sheet opens from the vendor's row on Vendors' list, its pill (CX1-ZED is on the vendors fixture, and on the catalogue) */
    const openSheet = async () => { byAct(p.d, "nav.vendors").click(); await p.work.quiet(); await p.work.quiet(); byAct(p.d.getElementById("vlist"), "vend.log", "CX1-ZED").click(); await p.work.quiet(); await p.work.quiet(); };
    const buy = async (set) => {
      await openSheet();
      const sheet = p.d.getElementById("vSheet");
      p.type(byAct(sheet, "record.trade.date"), "2026-10-02"); p.type(byAct(sheet, "record.trade.units"), "1"); p.type(byAct(sheet, "record.trade.total"), "100"); p.type(byAct(sheet, "record.trade.delivery"), "10");
      if (set) set(sheet);
      return sends(p, "/all/maker/inputs/purchase", sheet, "record.trade.send");
    };
    tile(trade, "Type", "sale");
    { const body = await sends(p, "/all/maker/inputs/sale", trade, "record.trade.send"); if (body !== null) failed.push("trade sale was sent " + JSON.stringify(body)); }
    tile(trade, "Type", "purchase");
    check("trade purchase", await buy(), { party: "CX1-ZED", freight: 10 });
    await openSheet();
    const books = tileValues(p.d.getElementById("vSheet"), "Book"), handovers = tileValues(p.d.getElementById("vSheet"), "Handover");
    for (const book of books) check("trade book " + book, await buy((sheet) => tile(sheet, "Book", book)), { product: book });
    for (const handover of handovers) check("trade handover '" + handover + "'", await buy((sheet) => tile(sheet, "Handover", handover)), { handover: handover || null });
    /* a loan: in kind or cash, borrowed or lent, and the book only for goods */
    const loan = p.form("Loan");
    p.w.localStorage.removeItem("saltMakerPending:/all/maker/inputs/loan");   /* the harness keeps a loan unsent on this device; a new one is sent beside it */
    p.type(byAct(loan, "record.loan.amount"), "5");
    for (const form of tileValues(loan, "Loan of")) {
      tile(loan, "Loan of", form);
      const body = await send("/all/maker/inputs/loan", loan, "record.loan.send");
      check("loan " + form, body, { form, amount: 5 });
      if (body && Object.hasOwn(body, "product") === (form === "cash")) failed.push("loan " + form + " product " + JSON.stringify(body));
    }
    tile(loan, "Loan of", "salt");
    for (const direction of tileValues(loan, "Direction")) {
      tile(loan, "Direction", direction);
      check("loan " + direction, await send("/all/maker/inputs/loan", loan, "record.loan.send"), { direction });
    }
    for (const book of tileValues(loan, "Book")) {
      tile(loan, "Book", book);
      check("loan book " + book, await send("/all/maker/inputs/loan", loan, "record.loan.send"), { product: book });
    }
    /* a gift */
    const gift = p.form("Gift");
    for (const book of tileValues(gift, "Book")) {
      tile(gift, "Book", book);
      check("gift book " + book, await send("/all/maker/inputs/gift", gift, "record.gift.send"), { product: book });
    }
    for (const handover of tileValues(gift, "Handover")) {
      tile(gift, "Handover", handover);
      check("gift handover '" + handover + "'", await send("/all/maker/inputs/gift", gift, "record.gift.send"), { handover: handover || null });
    }
    ok(failed.length === 0, "the count, the sale and purchase, the loan and the gift send, for every tile, the value its select sent: " + JSON.stringify(failed));
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }

  p = await open();
  try {
    const failed = [];
    const check = (name, body, want) => {
      const mismatch = Object.keys(want).filter((k) => !same(body && body[k], want[k]));
      if (!body || mismatch.length) failed.push(name + " " + JSON.stringify({ body, mismatch }));
    };
    const send = (route, section, act) => sends(p, route, section, act);
    /* a correction: the kind, and the new value of a field as a tile where the choices are few */
    const editor = p.form("Correct a row");
    /* 16 Oct 2026: a Fulfilment for one row went out against the book's first row, left as the picker's default */
    const rowPick = byAct(editor, "record.amend.row"), amendSend = byAct(editor, "record.amend.send");
    const unpicked = [rowPick.value, rowPick.selectedIndex, amendSend.disabled], unsent = await send("/all/maker/inputs/ledger-amend", editor, "record.amend.send");
    p.type(rowPick, "row-1");
    ok(unpicked[0] === "" && unpicked[1] === 0 && unpicked[2] === true && unsent === null && amendSend.disabled === false,
      "Correct a row opens on no row, its Send disabled and sending nothing, until a row is chosen: " + JSON.stringify([unpicked, unsent, amendSend.disabled]));
    for (const kind of tileValues(editor, "What to do")) {
      tile(editor, "What to do", kind);
      check("correct " + kind, await send("/all/maker/inputs/ledger-amend", editor, "record.amend.send"), { kind, rid: "row-1" });
    }
    p.type(byAct(editor, "record.amend.row"), "row-2");
    ok(same(tileValues(editor, "What to do"), ["Correction", "Fulfilment", "Cancellation"]) && tileValue(editor, "What to do") === "Cancellation",   /* 06 Dec 2026, Vendors part 8: Payment, Receipt and Default are a purchase's card's */
      "a purchase lot offers the same three kinds as tiles and keeps the one chosen while it is offered: " + tileValues(editor, "What to do").join());
    tile(editor, "What to do", "Correction");
    const values = [["unpriced", ["true", "false"]], ["stream", ["R2", "R3"]], ["handover", ["delivered", "collected"]], ["product", ["salt", "oil"]]];
    for (const [field, offered] of values) {
      p.type(byAct(editor, "record.amend.field"), field);
      const got = tileValues(editor, "New value");
      if (!same(got, offered)) failed.push("the new value of " + field + " offered " + JSON.stringify(got));
      for (const value of offered) {
        tile(editor, "New value", value);
        byAct(editor, "record.amend.add-change").click(); await p.work.quiet();
        const body = await send("/all/maker/inputs/ledger-amend", editor, "record.amend.send");
        const want = field === "unpriced" ? value === "true" : value;
        if (!body || !same(body.fields[field], want)) failed.push("correct " + field + "=" + value + " " + JSON.stringify(body));
      }
    }
    p.type(byAct(editor, "record.amend.field"), "party");
    ok(tileValues(editor, "New value") === null && byAct(editor, "record.amend.value").tagName === "SELECT", "a code, a list as long as the book, stays a select in a correction");
    /* a reminder hushed for a time */
    const tip = p.form("Desk reminders");
    for (const days of tileValues(tip, "Hide for")) {
      tile(tip, "Hide for", days);
      const body = await send("/all/maker/inputs/hush", tip, "record.tip.send");
      const want = days === "" || !body ? null : new Date(Date.parse(body.at) + 8 * 3600000 + Number(days) * 86400000).toISOString().slice(0, 10);
      check("hush '" + days + "'", body, { id: "dup:tip1", until: want });
    }
    /* an associate appointed, and an account for an associate's resale: the role */
    const appoint = p.form("Make an associate");
    p.type(byAct(appoint, "record.appoint.customer"), "CX1-ZED");
    const none = await send("/all/maker/inputs/appoint-existing", appoint, "record.appoint.send");
    ok(none === null && /Choose who, and as what/.test(appoint.textContent), "with no role chosen the form says so and sends nothing: " + appoint.textContent.slice(-60));
    for (const [i, kind] of tileValues(appoint, "As").entries()) {
      const code = ["CX1-ZED", "CX2-ZED"][i];
      p.type(byAct(appoint, "record.appoint.customer"), code);
      tile(appoint, "As", kind);
      check("appoint " + kind, await send("/all/maker/inputs/appoint-existing", appoint, "record.appoint.send"), { code, kind });
    }
    const newCustomer = p.form("New customer");
    tile(newCustomer, "Role", "bucket");
    check("a resale account", await send("/all/maker/inputs/add-id", newCustomer, "record.add-id.send"), { kind: "bucket", parent: "CA1-ZED", code: "CA1-ZED-R", tiers: null, vault: null });
    ok(failed.length === 0, "the correction, the level, the hush, the appointment and the resale account send, for every tile, the value their selects sent: " + JSON.stringify(failed));
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }
}
