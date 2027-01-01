/* test/maker-act.mjs: THE OWNER PAGE'S data-act HOOKS (docs/STATEMENTS.md).
 *
 * byAct is the one way a test finds a control on Salt Admin by what it does, never by its words, so a later change of
 * label, class or layout leaves the test where it was. richOwnerPage draws the page as the Counter's maker harness draws it
 * with the richest fixture there is: orders at every stage, a claim, links waiting, an account card open, every Record form,
 * a chat, a group order, the notice, the hours, the hand-over sheet. actAudit reads every control on it. */
import { JSDOM } from "jsdom";
import { webcrypto } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { landingPage, PSHAPE } from "../stmt/page.js";
import * as C from "../tools/stmt-crypto.mjs";
import { slipSeal } from "../tools/seed-vault.mjs";
import { installSockets } from "./live-fakes.mjs";
import { vendorAnswer, ORDERS_LIST } from "./vendor-fixtures.mjs";

/* ONE SLIP KEY, as the vault holds it (Phase 2b): an ECDH P-256 pair whose private half is sealed under an invented passphrase exactly as the vault seals
   it (PBKDF2 150,000 rounds, AES-GCM), and a four-byte JPEG sealed to its public half by the laptop's own slipSeal. Made once and kept, since the key takes a moment. */
let slipFix = null;
const SLIP_CACHE = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "test", "tmp", ".slip-fixture-cache.json");
export async function slipFixture() {
  if (slipFix) return slipFix;
  try {
    if (existsSync(SLIP_CACHE)) {
      const cached = JSON.parse(readFileSync(SLIP_CACHE, "utf8"));
      if (cached && cached.pass === "invented-local-pass" && cached.envelope && cached.sealed && cached.names && cached.places && cached.pub) {
        return (slipFix = cached);
      }
    }
  } catch (e) { /* cache miss or concurrent write: compute fresh */ }
  const keys = await webcrypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const pass = "invented-local-pass", jwk = await webcrypto.subtle.exportKey("jwk", keys.privateKey);
  const base = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  const b64 = (v) => Buffer.from(v).toString("base64");
  const seal = async (value) => {
    const salt = webcrypto.getRandomValues(new Uint8Array(16)), iv = webcrypto.getRandomValues(new Uint8Array(12));
    const aes = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    const ct = await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(JSON.stringify(value)));
    return { v: 1, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
  };
  const sealed = await slipSeal(await webcrypto.subtle.exportKey("jwk", keys.publicKey), new Uint8Array([255, 216, 255, 217]));
  /* the vault's other two envelopes, under the same password: an invented name and an invented place for the first customer's code (CX1-ZED) and nothing for the others */
  const nameOf = { "CX1-ZED": "Invented Person (Pudu)" }, placeOf = { "CX1-ZED": { addr: "Invented Lane", lat: 3.1, lng: 101.7, src: "waze", at: "2026-10-03T16:30:00.000Z" }, _base: { addr: "Invented base", lat: 3.1, lng: 101.6 } };
  /* pub, the slip key's public half, for a test that seals as a phone does (a spot under 'salt-pin v1', test/admin-ac-spot.mjs) */
  slipFix = { pass, envelope: await seal(jwk), sealed, names: await seal(nameOf), places: await seal(placeOf), nameOf, placeOf, pub: await webcrypto.subtle.exportKey("jwk", keys.publicKey) };
  try {
    mkdirSync(dirname(SLIP_CACHE), { recursive: true });
    const tmp = SLIP_CACHE + "." + process.pid;
    writeFileSync(tmp, JSON.stringify(slipFix));
    renameSync(tmp, SLIP_CACHE);
  } catch (e) { /* cache is best-effort */ }
  return slipFix;
}

/* what a card, or an item of a list, is told apart by */
export const ACT_KEYS = ["data-key", "data-maker-card", "data-u", "data-need", "data-link", "data-glink", "data-join", "data-acct", "data-thread", "data-reward-holder"];

/* the control inside root that has this act, and, with a key, inside the card (or as the list item) that carries it */
/* a place and, with a part, that part of it, entered as he enters them: a tap on the place's item, then on the part's tab */
export function enter(doc, place, part) {
  byAct(doc, "nav." + place).click();
  if (part) byAct(doc, "part." + place + "." + part).click();
}
/* the part that holds each of the six stages an older check names (what waits on him is in To do whatever its stage) */
export const PART_OF = { placed: "todo", confirmed: "open", ready: "open", paid: "open" };
export function byAct(root, act, key) {
  /* Orders' parts are To do, Open, Done and Ended, and Approve, which has no control in the Segment, is found at the bar's Approve, the way to it */
  const all = [...root.querySelectorAll('[data-act="' + act + '"]')];
  if (!all.length && act === "part.orders.approve") all.push(...root.querySelectorAll('[data-act="bar.approve"]'));
  /* Orders' More list is split up, and each part an older check names is found at the way to it now. Ledger check is the bar's indicator
     (Orders' own first); Group orders is a part of Settings; Payments they sent has no control, so it is entered by its address, as Needs you's cards and his alerts enter it */
  if (!all.length && act === "part.orders.ledger") all.push(...root.querySelectorAll('#oOrders [data-act="bar.ledger"], [data-act="bar.ledger"]'));
  if (!all.length && act === "part.orders.group") all.push(...root.querySelectorAll('[data-act="part.shop.group"]'));
  if (!all.length && act === "part.orders.payments" && key === undefined) {
    const doc = root.ownerDocument || root, w = doc.defaultView;
    return { click() { w.location.hash = "#orders/payments"; w.dispatchEvent(new w.Event("hashchange")); }, getAttribute: (k) => (k === "data-act" ? act : null), address: "#orders/payments" };
  }
  /* Record is not on the rail and its address lands on the new home (#record and #record/entry on Vendors,
     #record/customers on Customers, #record/pricing on Settings, Pricing), so a check that names nav.record or part.record.* goes the way a person does, by the address, and finds where it lands; a form is opened
     from its own home by openForm below */
  if (!all.length && key === undefined && (act === "nav.record" || /^part\.record\./.test(act))) {
    const doc = root.ownerDocument || root, w = doc.defaultView, part = act === "nav.record" ? "" : "/" + act.slice("part.record.".length);
    return { click() { w.location.hash = "#record" + part; w.dispatchEvent(new w.Event("hashchange")); }, getAttribute: (k) => (k === "data-act" ? act : null), address: "#record" + part };
  }
  if (key === undefined) return all[0] || null;
  const holds = (e) => ACT_KEYS.some((k) => e.getAttribute(k) === String(key));
  return all.find((c) => { for (let e = c; e && e !== root; e = e.parentElement) if (holds(e)) return true; return false; }) || null;
}

/* RECORD IS RETIRED, SO A FORM IS OPENED FROM ITS OWN HOME, as he opens it. openForm(p, slug, o) taps the row that opens the form in the forms' sheet and returns the form's section:
     new-customer      Customers' list head, New customer (o.vendor: Vendors' list head, New vendor)
     stock-count       Needs you, Stock by book, Count the shelf
     printed-sizes, desk-reminders   Settings, Pricing
     gift, rewards, offsets, make-an-associate, loan, change-a-name-or-place, place-on-the-map   the account card (o.user, a username), its own row
     repayment         the account card's loan row (o.loan, the loan's rid)
     sale-or-purchase  the address #row/<rid> (o.row), Ledger check's own road to Change a row
     correct-a-row     Change a row's Other fields (o.row)
     reopen-a-cancelled-order   the cancelled row's card under Ended (o.row)
   o.vendorPage (a code) taps the loan row on that vendor's page instead of an account card. The form's section is #makerInputs [data-form=slug], whether or not it is shown. */
export const FORM_ROW = { gift: "acct.gift", rewards: "acct.rewards", offsets: "acct.offsets", "make-an-associate": "acct.associate", loan: "acct.loan", "change-a-name-or-place": "acct.rename", "place-on-the-map": "acct.place" };
export async function openForm(p, slug, o = {}) {
  const { d, w, work } = p, q = () => work.quiet();
  const tap = async (act, key, root = d) => { const c = byAct(root, act, key); if (!c) throw new Error("openForm " + slug + ": no " + act + (key === undefined ? "" : " " + key) + " to tap"); c.click(); await q(); return c; };
  const card = async () => {
    await tap("nav.customers"); await tap("part.customers.accounts");
    const open = d.getElementById("aopen");
    if (!open.querySelector("[data-acct]") || (o.user && !open.querySelector('[data-acct="' + o.user + '"]'))) await tap("acct.open", o.user || "abcd-efgh");
    await q();
    return d.getElementById("aopen");
  };
  const address = async (hash) => { w.location.hash = hash; w.dispatchEvent(new w.Event("hashchange")); await q(); await q(); };
  if (slug === "new-customer") { if (o.vendor) { await tap("nav.vendors"); await tap("vend.new"); } else { await tap("nav.customers"); await tap("acct.new"); } }
  else if (slug === "stock-count") { await tap("nav.needs"); await tap("need.count"); }
  else if (slug === "units-out") { await tap("nav.needs"); await tap("need.nonrev"); }   /* units out with no sale, beside the Stock count under Stock by book */
  else if (slug === "printed-sizes" || slug === "desk-reminders") { await tap("nav.shop"); await tap("part.shop.pricing"); await tap(slug === "printed-sizes" ? "shop.sizes" : "shop.reminders"); }
  else if (slug === "repayment") {
    if (o.vendorPage) { await tap("nav.vendors"); await tap("vend.open", "a:" + o.vendorPage); await tap("vend.repay", o.loan, d.getElementById("vopen")); }
    else { const c = await card(); await tap("acct.repay", o.loan, c); }
  }
  else if (slug === "loan" && o.vendorPage) { await tap("nav.vendors"); await tap("vend.open", "a:" + o.vendorPage); await tap("vend.loan", o.vendorPage, d.getElementById("vopen")); }
  else if (FORM_ROW[slug]) { const c = await card(); await tap(FORM_ROW[slug], undefined, c); }
  else if (slug === "sale-or-purchase") await address("#row/" + o.row);   /* the Desk's own road to a row: an address, whose rid is a book rid (s901, p059, l12) */
  else if (slug === "correct-a-row") { await address("#row/" + o.row); await tap("record.trade.other"); }
  else if (slug === "reopen-a-cancelled-order") { await tap("nav.orders"); await tap("part.orders.ended"); await tap("order.open", "row:" + o.row); await tap("order.reopen", o.row); }
  else throw new Error("openForm: no home is known for " + slug);
  await q();
  return d.querySelector('#makerInputs [data-form="' + slug + '"]');
}
/* a check of what a form does, not of where it opens, wakes the forms as a person's first tap on any home does (here New customer at the head of Customers' list, which draws every form once into the forms' sheet) and
   shuts the sheet, leaving each form in #makerInputs to be read where it stands, shown or not */
export async function wakeForms(d, work) {
  /* a page whose own clock is real (the older Counter maker checks keep none of the harness's) is waited for by the clock */
  const quiet = async () => { if (work && work.quiet) await work.quiet(); else for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 25)); };
  const c = byAct(d, "acct.new"); if (!c) throw new Error("wakeForms: no New customer to tap");
  c.click(); await quiet();
  const b = byAct(d, "record.form-back"); if (b) { b.click(); await quiet(); }
}
/* Stock by book's figures, as the Desk's stock read gives them (a book each, the light the Desk judged), so Needs you draws the row that opens the Stock count */
export const STOCK_ANSWER = { ok: true, today: "2026-12-05", books: { salt: { shelf: 40, commit: 4, free: 36, transit: 0, coverDays: null, light: "green" }, oil: { shelf: 6, commit: 2, free: 4, transit: 10, coverDays: 9, light: "amber" } }, by: {} };
/* the forms' sheet: the dialog, its title, whether it is up, and Close */
export const formSheet = (d) => d.getElementById("mfSheet");
export const formSheetOpen = (d) => { const b = formSheet(d); return !!b && !b.hidden; };
export async function closeFormSheet(p) { const c = byAct(p.d, "record.form-back"); if (c) { c.click(); await p.work.quiet(); } }

/* THE CHANGE SHEET. Opens an open card's Change row and fills the fields named in o (qty, total, delivery, way,
   point, handed, rest, paid, by), then, unless o.go is false, taps Send the change. Returns the Sheet. Older checks drove the retired controls (the Handed over
   field, Change point, Record payment); each now goes through here and sends what those sent. */
export async function changeSheet(p, card, o = {}) {
  const { d, w, work } = p;
  byAct(card, "order.amend").click(); await work.quiet();
  const sh = d.getElementById("ynSheet");
  const set = (act, v) => { const e = byAct(sh, act); e.value = String(v); e.dispatchEvent(new w.Event("input", { bubbles: true })); e.dispatchEvent(new w.Event("change", { bubbles: true })); };
  if (o.way !== undefined) set("order.amend-way", o.way);
  if (o.qty !== undefined) set("order.amend-units", o.qty);
  if (o.total !== undefined) set("order.amend-total", o.total);
  if (o.delivery !== undefined) set("order.amend-delivery", o.delivery);
  if (o.point !== undefined) set("order.change-point", o.point);
  if (o.handed !== undefined) set("order.change-handed", o.handed);
  if (o.rest) byAct(sh, "order.change-rest", o.rest).click();
  if (o.paid !== undefined) set("order.change-paid", o.paid);
  if (o.by) byAct(sh, "order.change-by", o.by).click();
  if (o.go !== false) { d.getElementById("ynGo").click(); await work.quiet(); }
  return sh;
}
/* his collection points, as the Sheet's Point reads them: two, so a collection waiting at Ready offers a choice */
export const POINTS_ANSWER = (route) => route === "/all/maker/points" ? { ok: true, points: { v: 1, list: [{ code: "A2", lat: 3.1, lng: 101.2 }, { code: "B3", lat: 3.2, lng: 101.3 }] }, examples: [] } : undefined;

/* THE OPTION TILES OF A FORM (Phase 4a): a group is a fieldset.maker-tiles whose legend is the field's label, and a tile a radio in it. tile() taps
   one as he does and says whether there was one to tap; tileValue() is the value chosen ('' when none is), tileValues() the values offered, and tileGroup() the
   fieldset, which answers .value as the select it replaced did. A form is told its choice by the radio's change, so a test drives the tile and not the group. */
export function tileGroup(root, label) {
  const f = [...root.querySelectorAll("fieldset.maker-tiles")].find((g) => legendLabel(g.querySelector("legend")) === label);
  if (f) return f;
  /* a choice of two or three plain words is a Segment in a row; its name is the row's label, found as a legend's is */
  return [...root.querySelectorAll(".mseg")].find((s) => { const n = s.getAttribute("aria-labelledby") && s.ownerDocument.getElementById(s.getAttribute("aria-labelledby")); return n && legendLabel(n) === label; }) || null;
}
/* A LEGEND ABOUT A BOOK ENDS IN THE BOOK'S MARK AND NO WORD. legendLabel is the legend's words, then ", " and the code of the book that its mark stands for (read off the shape the
   mark tells a reader), so a test names a group "Starting level, salt" as it always did while the page draws the mark alone. A legend with no mark is just its words. */
export function legendLabel(legend) {
  /* on Salt Admin the legend ends in the book's typed tag, read off its class, as a mark was read off its shape */
  const g = legend.cloneNode(true), mark = g.querySelector(".pwith"), shape = mark ? (mark.querySelector(".sr") || { textContent: "" }).textContent : "", tag = g.querySelector(".salt-producttag"), chip = g.querySelector(".amb-chip");
  /* on Record a legend about a book ends in its chip, the book's name in ink */
  const chipped = chip && chip.textContent.trim().toLowerCase();
  if (chip) chip.remove();
  if (mark) mark.remove();
  const typed = tag && ([...tag.classList].find((c) => /^salt-producttag--/.test(c)) || "").replace("salt-producttag--", "");
  if (tag) tag.remove();
  const book = typed || chipped || shape && Object.keys(PSHAPE).find((k) => k !== "_" && PSHAPE[k] === shape);
  return g.textContent.trim() + (book ? ", " + book : "");
}
const segOpts = (g) => [...g.querySelectorAll("button.salt-segment__opt, button.amb-segment__opt")];
export function tileValues(root, label) { const g = tileGroup(root, label); return g ? (g.matches(".mseg") ? segOpts(g).map((b) => b.getAttribute("data-value")) : [...g.querySelectorAll("input")].map((r) => r.value)) : null; }
export function tileValue(root, label) { const g = tileGroup(root, label); return g ? (g.matches(".mseg") ? g.value : (g.querySelector("input:checked") || { value: "" }).value) : null; }
export function tile(root, label, value) {
  const g = tileGroup(root, label), r = g && (g.matches(".mseg") ? segOpts(g) : [...g.querySelectorAll("input")]).find((x) => (x.getAttribute("data-value") ?? x.value) === String(value));
  if (r) r.click();
  return !!r;
}

/* THE ONE UNLOCK (Phase 4b): one Sheet with one password field opens names, places and the slip key for the whole page. The Unlock in Shop > This device
   (vault.unlock, which is in the page whichever place shows) opens it, the password is typed into vault.passphrase and vault.open sends it. unlockPage does that and says whether the page settled;
   a form that used to take its own password field is now driven by calling this once, before it. */
export async function unlockPage(win, work, pass) {
  const doc = win.document;
  /* a gate's Unlock opens the Sheet; with none drawn, This device's Show names switch opens it */
  (byAct(doc, "vault.unlock") || doc.getElementById("vaultSwitch")).click();
  byAct(doc, "vault.passphrase").value = pass;
  byAct(doc, "vault.open").click();
  return work.quiet();
}

/* A YES OR NO ON SALT ADMIN IS A SHEET (Phase 2c), never a native confirm. A section that once stubbed window.confirm to say yes or no to whatever the page asked has each
   Sheet answered as it comes up instead: what it said (its title and its words) is put in asked, and answer() is read at that moment, true taking the one action and false the ghost, so a flow that
   awaits the question carries on as the stub's return would have sent it. The page's own ynGo and ynKeep are what is tapped. */
export function answerSheets(win, asked, answer = () => true) {
  const doc = win.document;
  new win.MutationObserver(() => {
    const sheet = doc.getElementById("ynSheet");
    if (!sheet || sheet.hasAttribute("data-answered")) return;
    sheet.setAttribute("data-answered", "");
    asked.push(sheet.querySelector(".salt-sheet__title, .amb-sheet__title").textContent + " " + sheet.textContent);
    doc.getElementById(answer() ? "ynGo" : "ynKeep").click();
  }).observe(doc.body, { childList: true });
}

/* THE CARD OF AN ORDER, as he gets it: a card is drawn for the order opened and for no other, so a test that wants
   an order's card gets the card standing for it, else enters the part its row is in (when that part is not showing) and taps the row. A
   card already standing is the same card, so a field typed in it is kept; asking for another order's closes this one, as it does for him. */
export function cardOf(doc, id) {
  const find = () => [...doc.querySelectorAll("[data-maker-card]")].find((c) => c.getAttribute("data-maker-card") === String(id)) || null;
  const there = find();
  if (there) return there;
  const row = [...doc.querySelectorAll('[data-act="order.open"]')].find((r) => r.getAttribute("data-key") === String(id));
  if (!row) return null;
  /* a row is a link inside its group, which carries the data-in */
  const parts = (row.closest("[data-in]") || row).getAttribute("data-in").split(" ").map((t) => t.replace(/^orders[.]/, ""));
  const here = doc.querySelector('.place[data-m="orders"][aria-current="page"]'), now = doc.querySelector('.aparts[data-place="orders"] [aria-selected="true"]');
  if (!here || !now || !parts.includes(now.getAttribute("data-part"))) { const tab = doc.querySelector('[data-act="part.orders.' + parts[0] + '"]'); if (tab) tab.click(); }
  row.click();
  return find();
}

/* ---- the audit ---- */
export const CONTROLS = 'button, input:not([type="hidden"]), select, textarea, summary, a[href], [role="button"], [role="tab"]';
/* his page: the roster shell, the ended screen, the one control of his in a customer's view, the sheet that shows a code, the look Sheet, the
   yes or no Sheet an order card asks on, and the Sheet of the one unlock */
/* the Vendors place's own sheets (Price history, Spend, Add a note) are audited with the rest */
/* the forms' sheet (Record's forms, each opened from its home) is audited with the rest */
/* This device's Backup check Sheet is audited with the rest */
export const OWNER_ROOTS = "#roster, #aEnded, #lock, .salt-sheet.ho, .amb-sheet.ho, #lookSheet, #ynSheet, #vaultSheet, .amb-sheet.vsheet, .amb-sheet.msheet, #backupSheet, #alertSheet, #chatPicSheet";
/* Approve's cards are article.amb-task, a Sheet dialog.amb-sheet; the salt-era names stay beside */
const CARDS = ".maker-card, .maker-input, .maker-extra-trade, .maker-reward, .maker-offer, .oacct, .ovendor, [data-need], .salt-sheet, .amb-sheet, article.amb-task, nav, #afil";
const PANELS = "#mHome, #oOrders, #oCustomers, #oVendors, #oShop, #oAccts, #oCards, #aEnded, #lock";
const where = (c) => {
  const at = c.closest(CARDS) || c.closest(PANELS);
  const key = at && ACT_KEYS.map((k) => at.getAttribute(k)).find(Boolean);
  return at ? (at.id ? "#" + at.id : at.tagName.toLowerCase() + "." + String(at.className).split(" ")[0]) + (key ? "[" + key + "]" : "") : "page";
};
export function actAudit(doc) {
  const roots = [...doc.querySelectorAll(OWNER_ROOTS)];
  const controls = [...new Set(roots.flatMap((r) => (r.matches(CONTROLS) ? [r] : []).concat([...r.querySelectorAll(CONTROLS)])))];
  const missing = [], seen = new Map(), clashes = [], acts = new Set();
  for (const c of controls) {
    const act = c.getAttribute("data-act");
    if (!act || !act.trim()) { missing.push(c.tagName.toLowerCase() + " " + JSON.stringify((c.textContent || c.getAttribute("aria-label") || c.getAttribute("data-m") || c.id || "").trim().slice(0, 40)) + " in " + where(c)); continue; }
    acts.add(act);
    const group = c.closest(CARDS) || c.closest(PANELS) || doc.body, id = act + "|" + (c.getAttribute("data-key") || "");
    const mine = seen.get(group) || seen.set(group, new Set()).get(group);
    if (mine.has(id)) clashes.push(act + (c.getAttribute("data-key") ? " [" + c.getAttribute("data-key") + "]" : "") + " twice in " + where(c)); else mine.add(id);
  }
  return { controls: controls.length, missing, clashes, acts };
}

/* ---- the richest fixture ---- */
const ISO = "2026-10-10T08:00:00.000Z", LATER = "2099-01-01T00:00:00.000Z";
const U1 = "abcd-efgh", U2 = "jkmn-pqrs", U3 = "tvwx-yz23", U4 = "4567-89ab";
const placed = { u: U1, product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [] };
const orders = () => [
  { ...placed, id: "ord-p1", status: "placed", mode: "collect", qty: 2, total: 200 },
  { ...placed, id: "ord-p2", status: "placed", mode: "deliver", qty: 1, total: 100, slot: "2099-10-12T08", slotSpan: "08:00-12:00", pin: true },
  { ...placed, id: "ord-p3", status: "placed", mode: "collect", qty: 1, total: 100 },
  { ...placed, id: "ord-p4", status: "placed", mode: "collect", qty: 1, total: 100, price: { from: "accept", state: "offered", offer: { total: 110, delivery: 0, until: LATER } } },
  { ...placed, id: "ord-a1", status: "acknowledged", mode: "collect", qty: 2, total: 200, payments: [
    { claim: "waiting", amount: 30, at: "2026-10-10T01:00:00.000Z" }, { claim: "waiting", amount: 500, at: "2026-10-10T02:00:00.000Z" }] },
  { ...placed, id: "ord-a2", status: "acknowledged", mode: "collect", qty: 1, total: 100, ledgerKey: "CX1-ZED|2026-10-10|100", again: ["ack", "pay", "cash", "move", "cancel", "amend"] },
  { ...placed, id: "ord-r1", status: "ready", mode: "collect", qty: 1, total: 100 },
  { ...placed, id: "ord-r2", status: "ready", mode: "collect", qty: 1, total: 100 },
  { ...placed, id: "ord-r3", status: "ready", mode: "collect", qty: 1, total: 100 },
  { ...placed, id: "ord-x1", status: "declined", mode: "collect", qty: 1, total: 100, again: ["pay"] }
];
const draft = (id, patch = {}) => ({ id, status: "pending", collection: "sales", product: "salt", qty: 1, total: 100,
  entry: { type: "SELL", party: "CX1-ZED", date: "2026-10-10" }, row: { qty: 1, total: 100, cost: 56 },
  cost: { total: 56 }, margin: { rm: 44, pct: 44 }, flags: ["Check before deciding"], ...patch });
const catalog = () => ({
  products: [{ product: "salt", saleReady: true, purchaseReady: true, tiered: true, drift: true, driftPresets: [{ name: "Gentle", value: 0.25 }] },
    { product: "oil", saleReady: true, purchaseReady: true, tiered: false, drift: false }],
  placed: { "CX1-ZED": [3.1, 101.7, "Pudu"] }, parties: ["CX1-ZED", "CX2-ZED", "SX1-ZED", "AX1-ZED", "AX1-ZED-R"],
  associates: [{ code: "AX1-ZED", resaleReady: true }],
  tierNames: ["Ambassador", "Titanium", "Platinum", "Gold", "Silver"], tierCustomers: ["CX1-ZED"],
  tierCards: [{ code: "CX1-ZED", product: "salt", held: "Gold", proposed: "Platinum", late: { level: "Silver", why: "paid late" } }],
  driftCustomers: ["CX1-ZED"], driftCards: [{ code: "CX1-ZED", product: "salt", held: true, value: 0.5, current: 0.1 }],
  loans: [{ rid: "loan-1", party: "CX1-ZED", remaining: 5, form: "cash",   /* what their sales have earned toward it, so the card draws Clear x by their sales (acct.loan-clear) for the act audit */
    sales: { times: 3, from: "2026-12-21", margin: 6, earned: 2, taken: 0, credit: 2, free: 2, left: 3, need: 9, cleared: 0.4, rows: 1, uncosted: 0 } }],
  loanParties: ["CX1-ZED", "AX1-ZED"],   /* who a loan may be with (the Desk names associates and partners); the fixture names both so the forms draw as before */
  rewards: [{ code: "AX1-ZED", held: 2, free: 2, associate: true, departed: false, action: "Redeem" }],
  rows: [{ rid: "row-1", party: "CX1-ZED", product: "salt", date: "2026-09-01", qty: 2, total: 200, direction: "SELL" }],
  correctionFields: [{ field: "qty", kind: "number", required: true }, { field: "cash", kind: "number", required: true }],
  revivable: [{ rid: "row-3", party: "CX1-ZED", product: "salt", date: "2026-09-02", qty: 1, total: 100, paid: 0, movedUnits: 0, cancelledOn: "2026-09-03" }],
  houseBoards: { salt: { sizes: [1, 5, 10], hidden: [] } }, tips: [{ id: "tip-1", title: "A tip", hush: null }],
  appointmentCustomers: ["CX1-ZED"], appointmentKinds: [{ kind: "reseller", stream: "R2" }],
  /* plan 1: what is owed both ways, as the Desk serves it (src/maker-inputs.js owedBothWays); none on the richest day, a test adds its own */
  today: "2026-10-10", owedMoney: [], owedGoods: []
});
const account = (u, code, patch = {}) => ({ username: u, code, account: true, t: { owed: 0, toGet: 0, refund: 0, pend: 0 }, flag: "clear",
  seen: { opens: 1, last: ISO, how: "link" }, sent: ISO, issued: "2026-10-01", ...patch });
const sheet = () => [
  account(U1, "CX1-ZED", { flag: "owes", t: { owed: 100, toGet: 0, refund: 0, pend: 0 }, alerts: true, tot: "Owes 100.00",
    pwMaster: { v: 1, salt: "AAAA", iv: "AAAA", ct: "AAAA" } }),
  { username: U2, code: "CX2-ZED", account: false },
  account(U3, "CX3-ZED", { locked: { from: 2, until: LATER }, seen: { opens: 0 } }),
  account(U4, "CX4-ZED", { sent: null, seen: { opens: 0 } }),
  { username: "0000-0000", code: "", account: true, test: true, state: "open", seen: { opens: 0 } }
];
const link = (id, patch) => ({ id, url: "https://example.test/g/" + id, qr: "data:image/png;base64,AAAA", made: ISO, opens: 0, ...patch });
const links = () => [
  link("s1", { standing: true, level: "Platinum" }), link("s2", { standing: true, level: "Gold" }), link("s3", { standing: true, level: "Silver" }),
  link("w1", { by: U1, approved: false, tier: 2 }), link("d1", { by: U1, approved: false, declined: true, tier: 2 }),
  link("r1", { by: U1, approved: true, revoked: true, level: "Gold", tier: 2 }), link("o1", { label: "A shop", tier: 2, opens: 2, last: ISO })
];

/* hash opens the page at an address; review, claims, threads, hours, bulletin and sheet change what each answers (each a function of the answer), for a test that wants
   other orders than the busy day's (links is the guest links). The page's intervals are kept, so a test fires the 30-second read itself; hold(route) keeps the answer to the
   next request for that route back (it is worked out when the request is made, so it is as old as the request) until the function it returns is called; fail is the routes
   that fail to be reached; refuse[route] = "the server's words" answers that route as a refusal (409, ok false, those words), as the Counter does; lapse(true) answers every read 401, as Access does when his
   sign-in has ended. probe: true leaves window.__owner(code) in the page, which evaluates code inside the page script's own scope (a test seam, the page is otherwise as served). assocAnswer changes the associates' report card, and inputsAnswer what Record's forms are told (the books, the customers, the rows, the tips), as the others change theirs. */
export async function richOwnerPage({ pageWork, failInputs = false, hash = "", review = null, claims = null, claimPreview = null, slip = false, threads = null, hours = null, bulletin = null, sheetAnswer = null, linksAnswer = null, failRoutes = [], probe = false, assocAnswer = null, inputsAnswer = null, retained = [], cryptoImpl = webcrypto, noKey = false, bare = false, extra = null, before = null, landing = landingPage }) {
  const sockets = [], posts = [], timers = [], store = new Map(), intervals = [], gates = new Map(), fail = new Set(failRoutes), reads = [], refuse = {}, wire = [];
  /* slip: true gives the page the vault's slip key (the passphrase is p.slipPass) and a sealed picture for any slip asked; the blob: URLs it draws are counted in p.urls; noKey: true files the names and places but no slip key; retained is extra [key, value] pairs kept in localStorage; cryptoImpl is the page's crypto; p.wire is every request that left the page */
  const fix = slip ? await slipFixture() : null, urls = { made: [], revoked: [] };
  const hold = (route) => { let release; gates.set(route, new Promise((r) => { release = r; })); return () => release(); };
  const via = (fn) => fn || ((j) => j);
  const ck = await C.contentKey("maker-act-secret", U1);
  const list = { at: ISO, week: { monday: "2026-10-05", label: "This week" }, soon: [], digest: "maker-act-list",
    products: [{ product: "salt", unit: "unit", basis: "tier", sizes: [{ q: 1, price: 100 }, { q: 5, price: 450 }] }] };
  const open = { ok: true, byMaster: true, session: "", assoc: true, wrapMaster: await C.wrapKey("fixture-master", ck),
    prices: Object.assign({ at: list.at, week: list.week.monday, digest: list.digest }, await C.encryptWith(ck, JSON.stringify(list))) };
  const ok200 = (value) => ({ ok: true, status: 200, json: async () => value });
  const answer = (route, init) => {
    if (route === "/open") return open;
    if (route === "/all/sheet") return via(sheetAnswer)({ ok: true, at: ISO, issue: "2026-10-01", accounts: sheet(), desk: { n: 2, at: ISO, moved: false }, stranger: "Silver" });
    if (route === "/all/refs") return via(linksAnswer)({ ok: true, refs: links(), tiers: ["Ambassador", "Platinum", "Gold", "Silver", "Bronze"] });
    if (route.startsWith("/all/account/")) return { ok: true, log: [{ how: "link", at: ISO, where: "An iPhone" }],
      devices: [{ id: "dev-1", label: "An iPhone", kept: true, at: ISO, last: ISO }] };
    if (route.startsWith("/all/signin/")) return { ok: true, msg: "Your link", url: "https://example.test/s/abc" };
    if (route === "/all/handover") return { ok: true, qr: ["101", "010", "101"], code: "ABCD-EFGH", exp: LATER };
    /* one associate with an account, so the report card's code is drawn as the control that opens it */
    if (route === "/all/assoc") return via(assocAnswer)({ ok: true, products: [{ product: "salt", rows: [{ id: "CX1-ZED", rank: 1, bought: 10, soldFor: 5, introduced: 2 }] }], at: ISO });
    if (route === "/all/maker/review") return (review || ((j) => j))({ ok: true, orders: orders(), drafts: [draft("d-1"),
      draft("d-2", { row: { qty: 1, total: 100, trip: "t1" } }), draft("d-3", { row: { qty: 1, total: 50, trip: "t1" }, product: "oil" })],
    refused: [{ why: "Refused for the fixture" }],
    queue: [{ id: "q-1", state: "held", canWithdraw: true, fingerprint: "f1" }, { id: "q-2", state: "refused", canRetry: true, fingerprint: "f2", why: "x" }] });
    /* a claim's rows, as the Desk's preview answers them: the rows its amount would settle, and what is left over */
    if (/^\/all\/maker\/claims\/[^/]+\/[^/]+\/preview$/.test(route)) return via(claimPreview)({ ok: true, hash: "c".repeat(64), rows: [{ date: "2026-10-08", rm: 50, owed: 60, rid: "s-fixture-1" }], left: 0, booked: false });
    if (fix && route === "/all/maker/vault/key") return { ok: true, vault: noKey ? null : fix.envelope };
    if (fix && route === "/all/maker/vault") return { ok: true, vault: fix.names };
    if (fix && route === "/all/maker/vault/addr") return { ok: true, vault: fix.places };
    if (fix && route.startsWith("/all/maker/slips/")) return { ok: true, slip: fix.sealed };
    if (route.endsWith("/preview")) return { ok: true, hash: "a".repeat(64), offerHash: "b".repeat(64), quote: 200, delivery: 10, card: 200,
      floor: 150, margin: { rm: 50, pct: 25 }, cost: { total: 150 }, usual: { rate: 100 }, flags: [], row: { qty: 2, total: 200 } };
    if (route === "/all/maker/inputs") return via(inputsAnswer)({ ok: true, products: ["salt", "oil"], catalog: catalog() });
    /* This customer, with a suggestion over their %, so Use it is drawn */
    if (route.startsWith("/all/maker/customer-reading/")) return { ok: true, reading: { customer: true, code: "CX1-ZED", rates: [{ date: "2026-10-01", rate: 100 }, { date: "2026-10-08", rate: 110 }],
      unitNow: 110, highest: 110, cadence: { every: 7, orders: 2, last: "2026-10-08" }, dueIn: 1, loyal: { units: 3, every: 20, earned: 0, paused: false, why: null, order: null, unit: null },
      cost: 58, held: 0, suggest: { pct: 0.1, why: "" }, gain: null, pair: false } };
    /* the Vendors place's two readings, a list of six vendors and a page for each, from test/vendor-fixtures.mjs */
    const vend = vendorAnswer(route);
    if (vend) return vend;
    if (route === "/all/maker/ledger") return { ok: true, version: 1, orders: 0, open: [], pending: [], recent: [] };
    if (route === "/all/maker/offsets") return { ok: true, offers: [{ code: "AX1-ZED", units: 1, rm: 100, saleDate: "2026-10-01", rid: "off-1" }] };
    if (route === "/all/maker/claims") return via(claims)({ ok: true, claims: [{ id: "c-1", u: U1, amount: 50, state: "waiting", slip: "s-1" },
      { id: "c-2", u: U1, amount: 20, state: "waiting" }] });
    if (route === "/all/maker/threads") return via(threads)({ ok: true, threads: [{ u: U1, msgs: [{ by: "customer", at: ISO, text: "Hello" }], quiet: null }] });
    if (route === "/all/maker/bulletin") return via(bulletin)({ ok: true, lines: ["Open late"] });
    /* the Desk's audience, so the sheet draws its books and its Pick */
    if (route === "/all/maker/audience") return { ok: true, reading: { today: ISO.slice(0, 10), books: ["salt", "oil"], codes: { "CX1-ZED": { last: ISO.slice(0, 10), books: ["salt", "oil"], n: 2 } } } };
    if (route === "/all/maker/pools") return { ok: true, pools: [{ id: "p-1", product: "salt", q: 1, target: 10, unitsIn: 3, joins: [1], state: "open", closeLeft: [] },
      { id: "p-2", product: "salt", q: 1, target: 10, unitsIn: 10, joins: [1], state: "closed", closeLeft: [{ id: "o-9", why: "No stock" }] }] };
    if (route === "/all/maker/hours") return via(hours)({ ok: true, config: { schedule: { days: [null, { open: "09:00", close: "17:00" }, null, null, null, null, null] }, manual: null },
      status: { open: true, source: "schedule" } });
    return { ok: true, accounts: [], refs: [], tiers: [], claims: [], threads: [], pools: [], lines: [] };
  };
  let failCash = false, lapsed = false;
  /* landing: the landingPage that draws it, stmt/page.js's unless a test gives another (the bundle as wrangler builds it) */
  const html = landing("", "maker-act-nonce", { master: "fixture-master", accounts: sheet().filter((a) => !a.test) });
  const dom = new JSDOM(probe ? html.replace("  function fmtWhen(v){", "  window.__owner=function(s){return eval(s);};\n  function fmtWhen(v){") : html, {
    url: "https://counter.fixture.test/all" + hash, runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(w) {
      Object.defineProperty(w, "crypto", { value: cryptoImpl, configurable: true });
      w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.scrollTo = () => {}; w.confirm = () => true;
      w.URL.createObjectURL = () => { const u = "blob:fixture-" + (urls.made.length + 1); urls.made.push(u); return u; };
      w.URL.revokeObjectURL = (u) => { urls.revoked.push(u); };
      w.setTimeout = (f, ms) => { timers.push({ f, ms, off: false }); return timers.length; };
      w.clearTimeout = (id) => { if (timers[id - 1]) timers[id - 1].off = true; };
      w.setInterval = (f, ms) => { intervals.push({ f, ms, off: false }); return intervals.length; };
      w.clearInterval = (id) => { if (intervals[id - 1]) intervals[id - 1].off = true; };
      /* a retained loan on this device, so the page draws the retained-input section; and two lines kept before saved lines were removed, which the page clears */
      /* bare: true keeps no retained loan, so a quiet day can be wholly quiet */
      if (!bare) w.localStorage.setItem("saltMakerPending:/all/maker/inputs/loan", JSON.stringify({ path: "/all/maker/inputs/loan",
        body: { at: ISO, form: "cash", direction: "in", code: "CX1-ZED", date: "2026-10-01", amount: 5 } }));
      w.localStorage.setItem("saltQuickReplies", JSON.stringify(["On my way", "Thank you"]));
      retained.forEach(([k, v]) => w.localStorage.setItem(k, v));
      /* before(w): a test's own stubs on the window (a service worker, a Notification) in place before the page's script runs */
      installSockets(w, sockets);   /* Speed Wave 2 L2: the owner's live socket connects to nothing; a test opens it by hand */
      if (before) before(w);
      w.fetch = async (path, init) => {
        const route = String(path);
        /* everything that leaves the page: the address, the method, the headers and the body, as a test reads them back */
        wire.push(String(path) + " " + ((init && init.method) || "GET") + " " + JSON.stringify((init && init.headers) || {}) + " " + ((init && init.body) || ""));
        if (init && init.method === "POST") posts.push({ route, body: init.body ? JSON.parse(init.body) : null });
        if (failCash && route.endsWith("/cash")) throw new Error("fixture: the answer was lost");
        if (failInputs && route === "/all/maker/inputs") throw new Error("fixture: the Desk could not be reached");
        if (fail.has(route)) throw new Error("fixture: the Desk could not be reached");
        if (Object.prototype.hasOwnProperty.call(refuse, route)) return { ok: false, status: 409, type: "basic", json: async () => (typeof refuse[route] === "object" ? { ok: false, ...refuse[route] } : { ok: false, error: refuse[route] }) };
        /* extra(route, body) answers a route of a test's own: undefined falls through, { refuse: words, detail } answers it as the Counter's refusal (409, or own.status), detail's fields beside the words */
        let own = extra ? extra(route, init && init.body ? JSON.parse(init.body) : null) : undefined;
        if (own && typeof own.then === "function") own = await own;   /* an answer a test works out (a Worker module of its own, in node) may be awaited */
        if (own && own.refuse) return { ok: false, status: own.status || 409, type: "basic", json: async () => ({ ...(own.detail || {}), ok: false, error: own.refuse }) };
        if (own) return ok200(own);
        if (!(init && init.method === "POST")) reads.push(route);
        if (lapsed) return { ok: false, status: 401, type: "basic", json: async () => ({}) };
        const body = answer(route, init);
        if (gates.has(route)) { const held = gates.get(route); gates.delete(route); await held; }
        return ok200(body);
      };
    }
  });
  const w = dom.window, d = w.document, work = pageWork(w);
  const card = (key) => cardOf(d, key);
  const snaps = [], snap = (name) => { snaps.push([name, actAudit(d)]); };
  const click = async (control) => { control.click(); await work.quiet(); };
  const type = (control, value) => { control.value = value; control.dispatchEvent(new w.Event("input", { bubbles: true })); control.dispatchEvent(new w.Event("change", { bubbles: true })); };
  return { dom, w, d, work, sockets, posts, wire, timers, intervals, hold, fail, refuse, reads, card, snaps, snap, click, type, urls, slipPass: fix && fix.pass, failCash: (v) => { failCash = v; }, lapse: (v) => { lapsed = v; } };
}

/* every stage, every card and every form drawn once: the page a person would have in front of them on the busiest day */
export async function drawEverything(p) {
  const { d, work, card, click, type } = p;
  await work.quiet();
  /* Record is retired; its forms stand in the forms' sheet, drawn once on the first home that opens one, so a form opened from its home is the whole of them for the audit */
  await openForm(p, "gift"); p.snap("the forms' sheet, Gift open"); await closeFormSheet(p);
  /* an extra book is drawn by the Log a purchase sheet, audited in the Vendors block below, since Record's form no longer holds Add a book */
  /* Orders > Approve (Phase 2c): the Desk's rows are the Approve card and the queue is a fold, shut and counted; Approve, Reject and a held entry's Withdraw each ask on the page's Sheet, let go with Keep.
     The group order's Close and the notice's Set and Clear ask on it too, each below where its own part is entered. */
  await click(byAct(d, "nav.orders")); await click(byAct(d, "part.orders.approve"));
  const row = d.querySelector('#makerDrafts [data-maker-card="draft:d-1"]');
  p.snap("the rows to approve, the queue shut");
  /* Approve and Reject choose; the bar's Confirm asks on the sheet, let go with Keep, and Clear lets the choice go */
  await click(byAct(row, "draft.approve")); p.snap("a Desk row chosen to approve, the bar standing");
  /* an approval alone goes on Confirm with no Sheet, so the Sheet is drawn for a rejection */
  await click(byAct(d.querySelector('#makerDrafts [data-maker-card="draft:d-1"]'), "draft.reject")); p.snap("the row chosen to reject instead");
  await click(byAct(d, "approve.confirm")); p.snap("Confirm with a rejection, asking on the sheet"); await click(byAct(d, "ask.keep"));
  await click(byAct(d, "approve.clear"));
  await click(byAct(d, "record.queue-toggle")); p.snap("the queue opened");
  await click(byAct(d, "queue.withdraw", "q-1")); p.snap("a held entry's Withdraw, asking on the sheet"); await click(byAct(d, "ask.keep"));
  await click(byAct(d, "record.queue-toggle"));
  /* the chat opened, an account card, the code sheet, an order placed for them (which stands Orders up, reading the review again) */
  await click(byAct(d, "nav.customers"));
  await click(byAct(d, "part.customers.messages"));
  await click(byAct(d, "chat.open", U1));
  /* Tell customers, its sheet with Who, a book and Pick each shown */
  await click(byAct(d, "chat.tell")); p.snap("Tell customers, Everyone");
  await click(byAct(d, "chat.tell-who", "book")); p.snap("Tell customers, Bought a book");
  await click(byAct(d, "chat.tell-who", "pick")); p.snap("Tell customers, Pick");
  await click(byAct(d, "vend.sheet-close"));
  await click(byAct(d, "part.customers.accounts"));
  await click(byAct(d, "acct.open", U1));
  await click(byAct(d.getElementById("aopen"), "acct.show-code"));
  await click(byAct(d.getElementById("aopen"), "acct.order-for"));
  /* the Vendors place, its list, a vendor's page, its three sheets (Price history, Spend, Add a note), a vendor that is also a customer, and Compare, each audited as it stands */
  await click(byAct(d, "nav.vendors"));
  p.snap("Vendors, the list");
  await click(byAct(d, "vend.open", "a:SP2-LUM"));
  p.snap("a vendor's page");
  await click(byAct(d, "vend.history", "SP2-LUM")); p.snap("Price history, a sheet"); await click(byAct(d, "vend.sheet-close"));
  await click(byAct(d, "vend.spend", "SP2-LUM")); p.snap("Spend, a sheet"); await click(byAct(d, "vend.sheet-close"));
  await click(byAct(d, "vend.note", "SP2-LUM")); p.snap("Add a note, a sheet"); await click(byAct(d, "vend.sheet-close"));
  /* Log a purchase, a sheet, with an extra book added (its Expected shown), and again with an entry kept on this phone, whose card stands above the form */
  await click(byAct(d, "vend.log", "SP2-LUM")); p.snap("Log a purchase, a sheet");
  await click(byAct(d.getElementById("vSheet"), "record.trade.add-book")); p.snap("Log a purchase, with another book");
  await click(byAct(d, "vend.sheet-close"));
  p.w.localStorage.setItem("saltMakerPending:/all/maker/inputs/purchase", JSON.stringify({ path: "/all/maker/inputs/purchase", body: { at: "2026-10-11T08:00:00.000Z", product: "salt", party: "SP2-LUM", date: "2026-10-11", qty: 2, total: 100, cash: 0, movedUnits: 0, handover: null, freight: 0 } }));
  await click(byAct(d, "vend.log", "SP2-LUM")); p.snap("Log a purchase, with an entry kept on this phone");
  await click(byAct(d, "vend.sheet-close"));
  p.w.localStorage.removeItem("saltMakerPending:/all/maker/inputs/purchase");
  await click(byAct(d, "vend.open", "a:CX1-ZED"));
  p.snap("a vendor that is also a customer");
  await click(byAct(d, "part.vendors.compare"));
  p.snap("Compare");
  await click(byAct(d, "part.vendors.vendors"));
  /* a stranger's link went with the links; Needs you is entered as before */
  await click(byAct(d, "nav.needs"));
  /* a cash hold, and a cash tap whose answer was lost, which offers Retry. A cash tap draws the card again, and a card is drawn for the order
     opened alone (Phase 1c), so each is audited as it stands. Orders is entered for the last time before the previews: entering it reads the review again */
  await click(byAct(d, "nav.orders")); await click(byAct(d, "part.orders.payments"));
  /* the account claims (Phase 2b): a row each, and the one opened is its card, which reads its rows, keeps its slip sealed until the passphrase opens the slip key and then draws
     it as a thumbnail, and asks on the Sheet; a claim whose rows could not be read offers them again */
  const c1 = "abcd-efgh:c-1", c2 = "abcd-efgh:c-2";
  p.snap("the account claims, a row each");
  await click(byAct(d, "claim.open", c1)); p.snap("a claim opened, its slip sealed");
  /* the one unlock (Phase 4b): the Sheet opened from the card's Unlock, then the password sent; a slip that could not be read offers to be opened again; Lock seals it */
  await click(byAct(d, "vault.unlock", c1)); p.snap("the one unlock, asking for the password");
  type(byAct(d, "vault.passphrase"), "not-the-password"); await click(byAct(d, "vault.open")); p.snap("the one unlock, refused");
  type(byAct(d, "vault.passphrase"), p.slipPass); await click(byAct(d, "vault.open")); p.snap("a claim opened, its slip drawn");
  await click(byAct(d, "claim.open", c1));
  p.fail.add("/all/maker/slips/abcd-efgh/s-1");
  await click(byAct(d, "claim.open", c1)); p.snap("a slip that could not be read, offering to open it again");
  p.fail.delete("/all/maker/slips/abcd-efgh/s-1");
  await click(byAct(d, "claim.view-slip", c1));
  await click(byAct(d, "vault.lock", c1)); p.snap("a claim opened, its slip locked again");
  await click(byAct(d, "claim.received", c1)); p.snap("a claim's Received, asking on the sheet"); await click(byAct(d, "claim.ask-keep"));
  await click(byAct(d, "claim.not-found", c1)); p.snap("a claim's Not found, asking on the sheet"); await click(byAct(d, "claim.ask-keep"));
  p.fail.add("/all/maker/claims/abcd-efgh/c-2/preview");
  await click(byAct(d, "claim.open", c2)); p.snap("a claim whose rows could not be read");
  p.fail.delete("/all/maker/claims/abcd-efgh/c-2/preview");
  await click(byAct(d, "claim.open", c2));
  /* re-aimed to the Change sheet (plan v2): the cash is its Received now by Cash, held ten seconds as before */
  await changeSheet(p, card("ord-r2"), { paid: 50, by: "cash" });
  p.snap("a cash hold, with its Undo");
  await changeSheet(p, card("ord-r3"), { paid: 50, by: "cash" });
  p.failCash(true);
  p.timers.filter((t) => t.ms === 10000 && !t.off).at(-1).f(); await work.quiet();
  p.failCash(false);
  p.snap("a cash tap whose answer was lost");
  card("ord-r1"); p.snap("a ready order");
  /* the sheets an order card asks on: a Cancel, a Decline with the place line, and a stage offered again; each is let go with Keep */
  await click(byAct(card("ord-r1"), "order.cancel")); p.snap("a Cancel, asking on the sheet"); await click(byAct(d, "order.ask-keep"));
  /* an order placed, a delivery with its charge, one raised for their yes, one offered again, one waiting on an offer, one with claims, a closed one */
  /* a card reads its own preview when its order is opened, and again when an input is changed */
  card("ord-p1"); await work.quiet(); p.snap("a placed order, previewed");
  /* the delivery charge is one select (the Agree inputs two by two) */
  { const fee = byAct(card("ord-p2"), "order.fee"); fee.value = "10"; fee.dispatchEvent(new p.w.Event("change", { bubbles: true })); await work.quiet(); } p.snap("a delivery, previewed");
  await click(byAct(card("ord-p2"), "order.decline")); p.snap("a Decline, asking on the sheet with its reason tiles"); await click(byAct(d, "order.ask-keep"));
  p.fail.add("/all/maker/orders/ord-p3/preview");
  type(byAct(card("ord-p3"), "order.total"), "150"); await work.quiet(); p.snap("a read that could not be made");
  p.fail.delete("/all/maker/orders/ord-p3/preview");
  await click(byAct(card("ord-p3"), "order.reread")); p.snap("a raise, previewed");
  p.refuse["/all/maker/orders/ord-p3/preview"] = "The order book could not be read.";
  type(byAct(card("ord-p3"), "order.total"), "160"); await work.quiet(); p.snap("a read the Desk refused, with its Details");
  delete p.refuse["/all/maker/orders/ord-p3/preview"];
  await click(byAct(card("ord-p3"), "order.reread"));
  card("ord-p4"); p.snap("an offer sent for their yes");
  card("ord-a1"); p.snap("an agreed order with claims waiting");
  /* Change the order (Phase 4c, glossary 5.2) is a Sheet of Units, Price (goods) and Delivery, let go with Not now */
  await click(byAct(card("ord-a1"), "order.amend")); p.snap("a Change the order, asking on the sheet with its figures"); await click(byAct(d, "order.ask-keep"));
  card("ord-a2"); await work.quiet(); p.snap("an agreed order offered again");
  card("ord-x1"); p.snap("a closed order with a stage he rejected");
  await click(byAct(card("ord-x1"), "order.again-pay")); p.snap("a stage offered again, asking on the sheet"); await click(byAct(d, "order.ask-keep"));
  /* the group orders, the shop's three parts and the report card */
  await click(byAct(d, "part.orders.group"));
  await click(byAct(d, "nav.shop"));
  await click(byAct(d, "part.shop.notice"));
  await click(byAct(d, "part.shop.practice"));
  await click(byAct(d, "part.shop.device"));
  /* This device's Backup check, its Sheet as it opens (test/backup-phone.mjs drives it) */
  await click(byAct(d, "backup.sheet")); p.snap("Backup check, the Sheet as it opens"); await click(byAct(d, "backup.close"));
  /* and its Alerts and wording (test/admin-push.mjs drives it) */
  await click(byAct(d, "alerts.choose")); p.snap("Alerts, the Sheet as it opens"); await click(byAct(d, "alerts.close"));
  await click(byAct(d, "nav.customers"));
  await click(byAct(d, "part.customers.associates"));
}

/* the states a page passes through that the busy page above is not in: sending an account its link in turn, to its end, and a Record that
   could not be read. Each is audited as it stands. */
export async function auditStates({ pageWork }) {
  const states = [];
  const p = await richOwnerPage({ pageWork, slip: true });
  try {
    await drawEverything(p);
    states.push(...p.snaps);   /* the order cards, each as it stood when opened: a card is drawn for the order opened alone */
    states.push(["the busy page", actAudit(p.d)]);
    await p.click(byAct(p.d, "need.send-turn"));
    states.push(["sending in turn", actAudit(p.d)]);
    await p.click(byAct(p.d, "need.turn-skip"));
    states.push(["the turn done", actAudit(p.d)]);
  } finally { p.w.close(); }
  /* the New sale sheet, each of its steps drawn: a list that could not be read, an associate's sale, a size and a charge typed, one over 250 still to go out, Undo, and one the Counter refused */
  const sk = await C.contentKey("sale-act-secret", U1), sl = { at: ISO, week: { monday: "2026-10-05", label: "This week" }, soon: [], digest: "sale-act-list",
    products: ["salt", "oil", "rice"].map((product) => ({ product, unit: "unit", basis: "tier", sizes: [{ q: 1, price: 100 }, { q: 5, price: 450 }] })) };
  const so = { ok: true, byMaster: true, session: "", assoc: true, wrapMaster: await C.wrapKey("fixture-master", sk), prices: Object.assign({ at: sl.at, week: sl.week.monday, digest: sl.digest }, await C.encryptWith(sk, JSON.stringify(sl))) };
  const sp = await richOwnerPage({ pageWork, bare: true, extra: (route) => (route === "/open" ? so : route === "/all/maker/customers/" + U1 + "/orders" ? { refuse: "they have five orders open already" }
    : route === "/all/orders/" + U1 ? { ok: true, claims: [], links: [], max: 0, orders: [{ id: "20261002000000-aaaa", at: "2026-10-02T00:00:00.000Z", status: "done", product: "salt", qty: 1, mode: "deliver", delivery: 20, place: "Taman Contoh", total: 100 }] } : undefined) });
  try {
    const tap = async (a, k) => { await sp.click(byAct(sp.d.getElementById("vSheet"), a, k)); await sp.work.quiet(); }, snap = (t) => states.push(["New sale, " + t, actAudit(sp.d)]);
    await sp.work.quiet(); await sp.click(byAct(sp.d, "sale.new")); snap("who"); sp.fail.add("/all/orders/" + U1); await tap("sale.who", U1); snap("their prices unread"); sp.fail.delete("/all/orders/" + U1);
    await tap("sale.reread"); await tap("sale.friend", "them"); snap("an associate's"); await tap("sale.other", "salt"); await tap("sale.fee", "other"); snap("a size and a charge typed");
    await tap("sale.fee", "20"); await tap("sale.size", "salt-5"); await tap("sale.gave", "later"); snap("still to go out"); await tap("sale.gave", "paid"); await tap("sale.book"); snap("Undo offered"); await tap("sale.next"); snap("one refused");
  } finally { sp.w.close(); }
  /* a day with purchases on Orders and Needs you (test/vendor-fixtures.mjs ORDERS_LIST): Needs you's purchase cards, a purchase's card and its three sheets, each audited as it stands */
  const pu = await richOwnerPage({ pageWork, extra: (route) => (route === "/all/maker/vendors" ? { ok: true, reading: ORDERS_LIST } : route === "/all/maker/stock" ? STOCK_ANSWER : undefined) });
  try {
    await pu.work.quiet(); await pu.work.quiet();
    states.push(["Needs you with purchases", actAudit(pu.d)]);
    const lotCard = async (id, part) => { enter(pu.d, "orders", part); await pu.work.quiet(); byAct(pu.d, "order.open", id).click(); await pu.work.quiet(); await pu.work.quiet(); return pu.d.querySelector('#makerReview [data-maker-card="' + id + '"]'); };
    const sheetOf = async (c, act, name) => { byAct(c, act).click(); await pu.work.quiet(); states.push([name, actAudit(pu.d)]); byAct(pu.d, "vend.sheet-close").click(); await pu.work.quiet(); };
    const c70 = await lotCard("lot:p070", "todo"); states.push(["a purchase's card", actAudit(pu.d)]);
    await sheetOf(c70, "lot.pill", "Goods received, a sheet"); await sheetOf(c70, "lot.change", "Change, a sheet");
    await sheetOf(await lotCard("lot:p071", "todo"), "lot.pill", "Money paid, a sheet");
    /* Needs you's Stock by book has the Stock count's row (Count the shelf), and a purchase cancelled with nothing paid or received has Reopen the order under Ended */
    states.push(["a cancelled purchase's card under Ended, with Reopen the order", (await lotCard("lot:p077", "ended"), actAudit(pu.d))]);
  } finally { pu.w.close(); }
  /* a vendor sent from New vendor offers Log a purchase for its code, since its Add ID waits under Approve and Vendors' list does not hold it yet */
  const nv = await richOwnerPage({ pageWork, slip: true });
  try {
    await nv.work.quiet();
    const form = await openForm(nv, "new-customer", { vendor: true });
    await unlockPage(nv.w, nv.work, nv.slipPass);
    const put = (act, v) => { const c = byAct(form, act); c.value = v; c.dispatchEvent(new nv.w.Event("input", { bubbles: true })); c.dispatchEvent(new nv.w.Event("change", { bubbles: true })); };
    put("record.add-id.name", "Zed Tester"); put("record.add-id.place", "Pudu");
    byAct(form, "record.add-id.send").click(); await nv.work.quiet(); await nv.work.quiet(); await nv.work.quiet();
    states.push(["New vendor sent, offering Log a purchase for its code", actAudit(nv.d)]);
  } finally { nv.w.close(); }
  /* a cash hold kept on this device for an order written off on the book, its answer never heard: Retry cash and Discard hold, then the Sheet Discard hold asks on */
  const heldOff = { ...placed, id: "ord-wo1", status: "ready", mode: "collect", qty: 1, total: 50, writtenOff: ISO };
  const ho = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: [heldOff] }),
    retained: [["saltMakerCash:ord-wo1", JSON.stringify({ v: 1, id: "ord-wo1", body: JSON.stringify({ rid: "0123456789abcdef0123456789abcdef", amount: 50 }), beforePaid: 0, confirmed: false })]] });
  try {
    await ho.work.quiet(); await ho.click(byAct(ho.d, "nav.orders")); ho.card("ord-wo1"); await ho.work.quiet();
    states.push(["a cash hold on an order written off, with Discard hold", actAudit(ho.d)]);
    await ho.click(byAct(ho.d, "order.cash-discard"));
    states.push(["Discard hold, asking on the sheet", actAudit(ho.d)]);
  } finally { ho.w.close(); }
  /* an order at Ready with every unit out and money owed, its card's one pill Paid and the Paid sheet it opens, a page of its own so the busy page's lists stay as they were */
  const pd = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: [{ ...placed, id: "ord-pd1", status: "ready", mode: "collect", qty: 1, moved: 1, total: 100 }] }) });
  try {
    await pd.work.quiet(); await pd.click(byAct(pd.d, "nav.orders")); pd.card("ord-pd1"); await pd.work.quiet();
    states.push(["an order out and owing, with Paid", actAudit(pd.d)]);
    await pd.click(byAct(pd.d, "order.paid", "ord-pd1"));
    states.push(["the Paid sheet", actAudit(pd.d)]);
  } finally { pd.w.close(); }
  /* an order with no row on the book, its rejected steps covered by one Not needed: a card of its own, so the busy page's lists stay as they were */
  const w = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: [{ ...placed, id: "ord-w1", status: "declined", mode: "collect", qty: 1, total: 100, again: ["ack", "move"], againWhole: true }] }) });
  try {
    await w.work.quiet(); w.card("ord-w1"); await w.work.quiet();
    states.push(["an order with no row, Not needed covering all", actAudit(w.d)]);
  } finally { w.w.close(); }
  /* plan 1: a day with money owed past term and goods to hand over, each a Needs you card of its own, so the busy page's lists stay as they were */
  const o = await richOwnerPage({ pageWork, inputsAnswer: (j) => { Object.assign(j.catalog, { owedMoney: [{ party: "CX1-ZED", rm: 150, since: "2026-09-20", due: "2026-09-21",
    rows: [{ rid: "row-1", key: "CX1-ZED|2026-09-01|200", product: "salt", rm: 150, since: "2026-09-20", due: "2026-09-21" }] }],
  owedGoods: [{ party: "CX2-ZED", rid: "row-1", key: "CX2-ZED|2026-10-05|99|oil", product: "oil", units: 1.5, date: "2026-10-05" }] }); return j; } });
  try {
    await o.work.quiet();
    states.push(["a day with money and goods owed", actAudit(o.d)]);
  } finally { o.w.close(); }
  /* a day with a regular to name, a mark on the calendar and a lapsed regular's Accept with its win-back line */
  const wbPreview = { ok: true, hash: "a".repeat(64), offerHash: "b".repeat(64), quote: 200, delivery: 10, card: 200, floor: 150, margin: { rm: 50, pct: 25 }, cost: { total: 150 }, usual: { rate: 100 }, flags: [], row: { qty: 2, total: 200 },
    winBack: { from: 0.2, to: 0.1, price: 180, now: 200, since: 35, gap: 7 } };
  const c3 = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: [{ ...placed, id: "ord-v3", status: "placed", mode: "collect", qty: 2, total: 200 }] }),
    inputsAnswer: (j) => { j.catalog.habits = [{ code: "CX1-ZED", state: "lapsed", since: 35, gap: 7, usual: 1, margin30: 60, owes: 0 }]; return j; },
    extra: (route) => route === "/all/maker/calendar" ? { ok: true, calendar: { v: 1, list: [{ id: "a1b2c3d4e5f6", name: "Hari Raya", from: "2027-03-10", to: "2027-03-14" }] } }
      : route === "/all/maker/orders/ord-v3/preview" ? wbPreview : undefined });
  try {
    await c3.work.quiet(); await c3.work.quiet();
    enter(c3.d, "shop", "calendar"); await c3.work.quiet();
    enter(c3.d, "needs"); await c3.work.quiet();
    c3.card("ord-v3"); await c3.work.quiet(); await c3.work.quiet();
    states.push(["a regular to name, a mark on the calendar and a win-back", actAudit(c3.d)]);
  } finally { c3.w.close(); }
  /* from 860px a card opens beside the list with every way of its row, the second choice among them; a queue key the
     Desk could not read and an override of the hours are cards of their own */
  const until = new Date(Date.now() + 6 * 3600e3).toISOString();
  const v = await richOwnerPage({ pageWork,
    before: (win) => { /* the split is two columns from 960px (his 860 became 960) */
    win.matchMedia = (mq) => ({ matches: /min-width:\s*(860|960)px/.test(mq) && !/max-width/.test(mq), media: mq, addEventListener() {}, removeEventListener() {}, addListener() {} }); },
    review: (j) => ({ ...j, unreadable: ["q:not-a-device"] }),
    hours: (j) => ({ ...j, status: { open: false, source: "manual", nextChange: until, nextOpen: until }, config: { ...j.config, manual: { open: false, until } } }),
    inputsAnswer: (j) => { Object.assign(j.catalog, { owedMoney: [{ party: "CX7-ZED", rm: 40, since: "2026-09-20", due: "2026-09-21", rows: [{ rid: "row-7", key: "CX7-ZED|2026-09-01|40", product: "salt", rm: 40, since: "2026-09-20", due: "2026-09-21" }] }], owedGoods: [] }); return j; } });
  try {
    await v.work.quiet();
    await v.click(byAct(v.d, "nav.needs"));
    /* a Watch card has no control on the list (Ambient 0.7.5), so its Change is audited in the open card */
    for (const key of ["l:w1", "k:tvwx-yz23", "c:abcd-efgh:c-1", "$:CX7-ZED", "w:hours", "w:notice"]) {
      const c = v.d.querySelector('#nlist [data-need="' + key + '"] .need-tap');
      if (c) { await v.click(c); states.push(["the open card beside Needs you, " + key, actAudit(v.d)]); }
    }
  } finally { v.w.close(); }
  /* a payment on the card asking once, and a practice account folded at the foot */
  const k = await richOwnerPage({ pageWork, review: (j) => { const a = j.orders.find((x) => x.id === "ord-a1"); a.payments = a.payments.filter((x) => x.claim === "waiting").slice(0, 1); return j; },
    claims: (j) => { j.claims.push({ id: "c-x", u: "u-practice", amount: 10, state: "waiting", test: true, at: new Date().toISOString() }); return j; } });
  try {
    await k.work.quiet();
    await k.click(byAct(k.d, "need.received", "p:ord-a1"));
    states.push(["a payment asking once on its Needs you card, a practice account folded", actAudit(k.d)]);
  } finally { k.w.close(); }
  const q = await richOwnerPage({ pageWork, failInputs: true });
  try {
    await q.work.quiet();
    await q.click(byAct(q.d, "nav.customers")); await q.click(byAct(q.d, "acct.new"));
    states.push(["the forms' sheet when the forms could not be read", actAudit(q.d)]);
  } finally { q.w.close(); }
  /* plan 3: an order of several books, its split read, and a buyer's same-day rows offered as one (test/admin-trips.mjs proves what each does) */
  const line = (rid, product, qty, total) => ({ rid, product, qty, total, delivery: 0, paid: 0, owed: total, handed: 0, left: qty, waiting: 0, open: true });
  const trip = { trip: "t1791900000000", party: "CX1-ZED", date: "2026-10-10", owed: 300, paid: 0, handedLines: 0, waiting: 0, lines: [line("tr-1", "salt", 1, 200), line("tr-2", "oil", 2, 100)] };
  const day = { ...trip, trip: undefined, rids: ["dy-1", "dy-2"], party: "CX2-ZED", lines: [line("dy-1", "salt", 1, 200), line("dy-2", "oil", 2, 100)] };
  /* his flow: a row of the book as an order, and Completed paged (test/admin-flow.mjs proves what each does) */
  const bookRow = (rid, stage, f) => ({ rid, party: "CX3-ZED", product: "salt", date: "2026-10-10", key: "CX3-ZED|2026-10-10|200|" + rid, qty: 1, total: 200, delivery: 10, paid: 0, owed: 210, handed: 0, left: 1, waiting: 0, stage, ...f });
  const rows = [bookRow("rw-1", "confirmed"), bookRow("rw-2", "confirmed", { qty: 2, total: 400, owed: 410, handed: 1, left: 1, closeAt: 200 })].concat(Array.from({ length: 51 }, (_, i) => bookRow("rd-" + i, "done", { paid: 210, owed: 0, handed: 1, left: 0 })));
  const part = { id: "20261010010000-actprt", u: "u-act-part", status: "ready", qty: 2, total: 200, delivery: 0, paid: 0, moved: 1, product: "salt", mode: "collect", at: "2026-10-10T01:00:00.000Z", payments: [], msgs: [], history: [] };
  const t = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: (j.orders || []).concat([part]), trips: [trip], sameDay: [day], rows }),
    extra: (route) => route === "/all/maker/trip-split" ? { ok: true, split: { trip: trip.trip, amount: 50, shares: [{ rid: "tr-1", product: "salt", rm: 50, owed: 200 }] } } : undefined });
  try {
    await t.work.quiet();
    await t.click(byAct(t.d, "nav.orders"));
    const tc = t.card("trip:" + trip.trip);
    t.type(byAct(tc, "trip.pay-amount", trip.trip), "50");
    await t.click(byAct(tc, "trip.pay-split", trip.trip));
    states.push(["an order of several books, its split read", actAudit(t.d)]);
    t.card("day:dy-1+dy-2"); await t.work.quiet();
    states.push(["a buyer's same-day rows offered as one order", actAudit(t.d)]);
    t.card("row:rw-1"); await t.work.quiet();
    states.push(["a row of the book as an order", actAudit(t.d)]);
    t.card("row:rw-2"); await t.work.quiet();
    states.push(["a row of the book with goods out", actAudit(t.d)]);
    await t.click(byAct(t.d, "part.orders.open")); t.card(part.id); await t.work.quiet();
    states.push(["a site order with goods out", actAudit(t.d)]);
    await t.click(byAct(t.d, "part.orders.ledger")); await t.work.quiet();
    states.push(["the Ledger with its tie-out", actAudit(t.d)]);
    await t.click(byAct(t.d, "part.orders.done"));
    states.push(["Completed, paged", actAudit(t.d)]);
  } finally { t.w.close(); }
  /* a customer's claim among the rows to approve: its link to the payment card (clarity part 4) */
  const cl = await richOwnerPage({ pageWork, review: (j) => ({ ...j, drafts: [draft("d-c", { entry: { type: "SELL", party: "CX1-ZED", date: "2026-10-10", claim: { id: "c-1" } } })] }) });
  try {
    await cl.work.quiet();
    await t.click(byAct(cl.d, "nav.orders")); await t.click(byAct(cl.d, "part.orders.approve"));
    states.push(["a claim's row to approve", actAudit(cl.d)]);
  } finally { cl.w.close(); }
  /* his collection points, a list of two, and the Sheet Ready to collect asks on (with one point it asks nothing, so the list holds
     two for the Sheet to be drawn); an override filed, so For now draws its way back to the weekly hours */
  const pt = await richOwnerPage({ pageWork, hours: (j) => { j.config.manual = { open: false, until: "2099-01-01T00:00:00.000Z" }; j.status = { open: false, source: "manual" }; return j; },
    extra: (route) => route === "/all/maker/points"
    ? { ok: true, points: { v: 1, list: [{ code: "A2", lat: 3.11111, lng: 101.22222 }, { code: "B3", lat: 3.2, lng: 101.3 }] }, examples: [] }
    : route === "/all/maker/geo/search" ? { ok: true, places: [{ name: "Zorvel Square", where: "Quindle", lat: 3.1, lng: 101.6 }] } : undefined });
  try {
    await pt.work.quiet();
    await pt.click(byAct(pt.d, "nav.shop")); await pt.click(byAct(pt.d, "part.shop.hours")); await pt.work.quiet();
    states.push(["his collection points", actAudit(pt.d)]);
    /* a place typed in New point, and the places the search found standing under it */
    const ptPlace = byAct(pt.d, "points.place"); ptPlace.value = "Zorv"; ptPlace.dispatchEvent(new pt.w.Event("input", { bubbles: true }));
    pt.timers.filter((x) => x.ms === 350 && !x.off).forEach((x) => { x.off = true; x.f(); }); await pt.work.quiet();
    states.push(["the places found under Place", actAudit(pt.d)]);
    /* a day of the week chart opened, its pickers and quick buttons */
    await pt.click(byAct(pt.d, "hours.day", "Monday")); await pt.work.quiet();
    states.push(["a day of the hours opened", actAudit(pt.d)]);
    /* a second span, Copy to's chips, a date being added, then added, and Done with its Undo */
    await pt.click(byAct(pt.d, "hours.day-add", "Monday")); await pt.click(byAct(pt.d, "hours.day-copy", "Monday")); await pt.work.quiet();
    states.push(["a day with two spans and its Copy to chips", actAudit(pt.d)]);
    await pt.click(byAct(pt.d, "hours.date-add")); await pt.work.quiet();
    states.push(["a date being added", actAudit(pt.d)]);
    await pt.click(byAct(pt.d, "hours.date-new")); await pt.work.quiet();
    states.push(["a date added and opened", actAudit(pt.d)]);
    await pt.click([...pt.d.querySelectorAll('[data-act="hours.save"]')][0]); await pt.work.quiet();
    states.push(["the hours saved, Undo offered", actAudit(pt.d)]);
    await pt.click(byAct(pt.d, "nav.orders"));
    await pt.click(byAct(pt.card("ord-a1"), "order.ready-collect")); await pt.work.quiet();
    states.push(["Ready to collect asking which point", actAudit(pt.d)]);
    /* the Change sheet of a Ready collection, with his two points and a part handed over, so Point, Handed over and The rest are drawn */
    await pt.click(byAct(pt.d, "order.ask-keep"));
    byAct(pt.card("ord-r1"), "order.amend").click(); await pt.work.quiet(); await pt.work.quiet();
    { const h = byAct(pt.d.getElementById("ynSheet"), "order.change-handed"); h.value = "0.5"; h.dispatchEvent(new pt.w.Event("input", { bubbles: true })); }
    states.push(["a Ready collection's Change sheet, with a point and a part handed over", actAudit(pt.d)]);
    await pt.click(byAct(pt.d, "order.ask-keep"));
  } finally { pt.w.close(); }
  /* the Change sheet's take-back (Paid so far and its reason) on a part handed over, and a delivery's When with a later window waiting on them */
  const v4o = { u: "abcd-efgh", product: "salt", msgs: [], payments: [], history: [] };
  const v4 = await richOwnerPage({ pageWork, extra: POINTS_ANSWER, review: (j) => { j.orders.push(
    { ...v4o, id: "ord-v4d", status: "ready", mode: "collect", qty: 2, total: 200, delivery: 0, moved: 1, paid: 100 },
    { ...v4o, id: "ord-v4w", status: "acknowledged", mode: "deliver", qty: 1, total: 100, delivery: 5, slot: "2000-01-01T08", slotSpan: "08:00-12:00",
      winOffer: { id: "w1", state: "offered", slot: "2099-01-01T08", slotSpan: "08:00-12:00", until: "2099-01-01T00:00:00.000Z", was: "2000-01-01T08", wasSpan: "08:00-12:00" } }); return j; } });
  try {
    await v4.click(byAct(v4.d, "nav.orders"));
    for (const id of ["ord-v4d", "ord-v4w"]) {
      for (const part of ["open", "todo", "done"]) { if (v4.card(id) && byAct(v4.card(id), "order.amend")) break; await v4.click(byAct(v4.d, "part.orders." + part)); const r = byAct(v4.d, "order.open", id); if (r) await v4.click(r); }
      byAct(v4.card(id), "order.amend").click(); await v4.work.quiet(); await v4.work.quiet();
      states.push([id === "ord-v4d" ? "a part handed over's Change sheet, with Paid so far and its reason" : "a delivery's Change sheet, its When and a later window asked", actAudit(v4.d)]);
      await v4.click(byAct(v4.d, "order.ask-keep"));
    }
  } finally { v4.w.close(); }
  /* the three practice accounts open, so Practice draws Open the test page */
  const tp = await richOwnerPage({ pageWork, sheetAnswer: (j) => ({ ...j, accounts: j.accounts.concat(["0000-0001", "0000-0002"].map((u) => ({ username: u, code: "", account: true, test: true, state: "open", seen: { opens: 0 } }))) }) });
  try {
    await tp.work.quiet();
    await tp.click(byAct(tp.d, "nav.shop")); await tp.click(byAct(tp.d, "part.shop.practice")); await tp.work.quiet();
    states.push(["the practice accounts, all three open", actAudit(tp.d)]);
  } finally { tp.w.close(); }
  /* a row's move asking once draws its Yes and Not now */
  const ra = await richOwnerPage({ pageWork });
  try {
    await ra.work.quiet();
    await ra.click(byAct(ra.d, "nav.orders")); await ra.click(byAct(ra.d, "part.orders.todo")); await ra.click(byAct(ra.d, "order.move", "ord-p4")); await ra.work.quiet();
    states.push(["a row's move asking once", actAudit(ra.d)]);
  } finally { ra.w.close(); }
  /* a row open in the sale form draws Other fields and Cancel this sale, and a Ledger row's reference opens it */
  const led = { rid: "row-1", date: "2026-09-01", customer: "CX1-ZED", product: "salt", qty: 2, total: 200, owed: 200, advance: 0, moved: 0, stage: "Agreed" };
  const se = await richOwnerPage({ pageWork,
    inputsAnswer: (j) => { j.catalog.rows = (j.catalog.rows || []).map((r) => r.rid === "row-1" ? { ...r, cancellation: { pay: "nothing paid", deliv: "nothing handed over", order: "cancelled", refundRM: null } } : r); return j; },
    extra: (route) => route === "/all/maker/ledger" ? { ok: true, version: 1, orders: 1, open: [led], pending: [], recent: [] } : undefined });
  try {
    await se.work.quiet();
    await se.click(byAct(se.d, "nav.orders")); await se.click(byAct(se.d, "part.orders.ledger")); await se.work.quiet();
    await se.click(byAct(se.d, "ledger.open", "row-1")); await se.work.quiet();
    states.push(["a Ledger row open in the sale form", actAudit(se.d)]);
  } finally { se.w.close(); }
  /* Needs you draws every card under the list, then the two sheets their ways open: the weekly target, and his cash figures with a loan to date */
  const wkStock = { ok: true, today: "2026-12-18", books: { salt: { shelf: 3, free: 1, commit: 2, coverDays: 7, transit: 0, light: "amber" } }, by: {} };
  const wkRow = (week, partial) => ({ week, partial, units: null, revenue: 100, margin: 40, noCost: 0, cashIn: 90, undatedPays: 0, cover: null, turned: { orders: 0, units: null }, fresh: 0, lapsed: 0, freshCodes: [], lapsedCodes: [] });
  const wkReading = { today: "2026-12-18", weeks: ["2026-12-14", "2026-12-07"], days: 5, books: { salt: [wkRow("2026-12-14", true), wkRow("2026-12-07", false)] },
    all: [wkRow("2026-12-14", true), wkRow("2026-12-07", false)], targets: { v: 1, at: null, books: {}, all: null }, against: { salt: null, all: null }, wow: { all: null, salt: null } };
  const wkTurned = { since: "2026-11-19", until: "2026-12-18", days: 30, preOrders: [], pre: { orders: 0, units: 0, waiting: 0, waitingUnits: 0 }, byBook: { salt: { orders: 1, units: 1, rm: 100, byWhy: { none: 1 } } },
    rows: [{ id6: "a1b2c3", code: "CA4-DAM", product: "salt", units: 1, rm: 100, at: "2026-12-16T03:00:00Z", day: "2026-12-16", kind: "declined", why: "none", pre: false, short: false }] };
  const wkCash = { today: "2026-12-18", known: true, opening: 500, cashOn: "2026-12-18", run: 0, inAll: 100, outAll: 0, ordersRead: true, refundsRead: true, forecastToday: true,
    low: { day: "2026-12-18", rm: 500 }, lowSure: null, under: null, nextLot: null, loans: [{ rid: "l001", direction: "in", party: "CS6-PER", day: null }], undated: [],
    rows: [{ d: 0, day: "2026-12-18", in: 100, out: 0, cash: 600, lines: [{ label: "CX1-ZED pays", dir: "in", rm: 100, sure: "agreed" }] }] };
  const wk = await richOwnerPage({ pageWork, extra: (route) => (route === "/all/maker/stock" ? wkStock : route === "/all/maker/week" ? { ok: true, reading: wkReading }
    : route === "/all/maker/turned" ? { ok: true, reading: wkTurned } : route === "/all/maker/cash" ? { ok: true, reading: wkCash } : undefined) });
  try {
    await wk.work.quiet();
    await wk.click(byAct(wk.d, "nav.needs")); await wk.work.quiet(); await wk.work.quiet();
    states.push(["Stock by book with the week", actAudit(wk.d)]);
    for (const [act, name] of [["week.target.open", "the weekly target's sheet"], ["cash.plan.open", "the cash figures' sheet"]]) {
      await wk.click(byAct(wk.d, act)); await wk.work.quiet();
      states.push([name, actAudit(wk.d)]);
    }
  } finally { wk.w.close(); }
  /* a salt count is due: its to-do, and the count form it opens */
  const ctRead = { sales: {}, keys: {}, count: { book: "salt", every: 2, since: 2, due: true, last: { day: "2026-10-06", at: null, qty: 11, short: 0, unshared: false } } };
  const ct = await richOwnerPage({ pageWork, extra: (route) => (route === "/all/maker/margins" ? { ok: true, reading: ctRead } : undefined) });
  try {
    await ct.work.quiet(); await ct.click(byAct(ct.d, "nav.needs")); await ct.work.quiet();
    states.push(["a salt count due", actAudit(ct.d)]);
    await ct.click(byAct(ct.d, "need.count-due")); await ct.work.quiet();
    states.push(["the count form its to-do opens", actAudit(ct.d)]);
  } finally { ct.w.close(); }
  /* an order's conversation is opened in Messages, its box and moves drawn there */
  const mt = await richOwnerPage({ pageWork });
  try {
    await mt.work.quiet();
    await mt.click(byAct(mt.d, "nav.orders")); await mt.click(byAct(mt.d, "part.orders.todo")); await mt.click(byAct(mt.d, "order.open", "ord-p1")); await mt.work.quiet();
    await mt.click(byAct(mt.d, "order.messages", "ord-p1")); await mt.work.quiet();   /* the card's Messages row opens the order's conversation in Messages */
    states.push(["an order's conversation open in Messages", actAudit(mt.d)]);
  } finally { mt.w.close(); }
  /* a line that answers one drawn above it carries Go to quote (chat.line-quote) in its acts */
  const QA = "2026-10-10T08:05:00.000Z";
  const qt = await richOwnerPage({ pageWork, threads: () => ({ ok: true, threads: [{ u: U1, quiet: null, msgs: [{ by: "customer", at: ISO, text: "Hello" },
    { by: "desk", at: QA, text: "Hello to you", re: { id: "c:" + ISO, by: "customer", text: "Hello" } }] }] }) });
  try {
    await qt.work.quiet();
    await qt.click(byAct(qt.d, "nav.customers")); await qt.click(byAct(qt.d, "part.customers.messages")); await qt.click(byAct(qt.d, "chat.open", U1)); await qt.work.quiet();
    states.push(["a line that answers one drawn above it", actAudit(qt.d)]);
  } finally { qt.w.close(); }
  /* an unsent reply is his line Not sent in the chat, its menu Open while it is sealed on this phone (chat.open-retained), or
     Send again once open or once a send did not go (chat.send-again), then Delete (chat.cancel-retry) */
  const RID = "0123456789abcdef0123456789abcdef";
  const ur = await richOwnerPage({ pageWork, retained: [["saltMakerChat:" + U1 + ":" + RID, JSON.stringify({ v: 1, u: U1, rid: RID, at: ISO, envelope: { v: 1, iv: "AAAAAAAAAAAAAAAA", ct: "AAAA" } })]] });
  try {
    await ur.work.quiet();
    await ur.click(byAct(ur.d, "nav.customers")); await ur.click(byAct(ur.d, "part.customers.messages")); await ur.click(byAct(ur.d, "chat.open", U1)); await ur.work.quiet();
    await ur.click(byAct(ur.d, "chat.line", "unsent"));
    states.push(["an unsent reply sealed on this phone, its menu open", actAudit(ur.d)]);
  } finally { ur.w.close(); }
  const us = await richOwnerPage({ pageWork });
  try {
    await us.work.quiet();
    await us.click(byAct(us.d, "nav.customers")); await us.click(byAct(us.d, "part.customers.messages")); await us.click(byAct(us.d, "chat.open", U1)); await us.work.quiet();
    us.fail.add("/all/maker/threads/" + U1);
    const box = byAct(us.d, "chat.reply", U1) || us.d.querySelector("#makerChatOpen textarea");
    box.value = "On the way"; box.dispatchEvent(new us.w.Event("input", { bubbles: true }));
    await us.click(byAct(us.d, "chat.send")); await us.work.quiet();
    await us.click(byAct(us.d, "chat.line", "unsent"));
    states.push(["an unsent reply that did not go, its menu open", actAudit(us.d)]);
  } finally { us.w.close(); }
  /* a PDF of theirs with the vault open: Open first in its line's menu (chat.file-open), and the sheet it
     opens, its close (chat.file-close) and Open the PDF (chat.file-give, standing hidden until the PDF is opened) */
  const PDF = "0123456789abcdef0123456789abcdef";
  const pf = await richOwnerPage({ pageWork, slip: true, threads: () => ({ ok: true, threads: [{ u: U1, quiet: null, msgs: [{ by: "customer", at: ISO, text: "PDF", pic: PDF, doc: 2048 }] }] }) });
  try {
    await pf.work.quiet();
    await unlockPage(pf.w, pf.work, pf.slipPass);
    await pf.click(byAct(pf.d, "nav.customers")); await pf.click(byAct(pf.d, "part.customers.messages")); await pf.click(byAct(pf.d, "chat.open", U1)); await pf.work.quiet();
    await pf.click(byAct(pf.d, "chat.line", "c:" + ISO));
    await pf.click(byAct(pf.d, "chat.file-open", "c:" + ISO)); await pf.work.quiet();
    states.push(["a PDF of theirs, its sheet open", actAudit(pf.d)]);
  } finally { pf.w.close(); }
  /* a voice note of theirs with the vault open: its play circle (chat.voice-play) and its bar, which opens its
     line's menu (chat.line); the circle that records and the recording line's bin and stop stand in every open chat's box, hidden until they can be used */
  const VN = "fedcba9876543210fedcba9876543210";
  const vn = await richOwnerPage({ pageWork, slip: true, threads: () => ({ ok: true, threads: [{ u: U1, quiet: null, msgs: [{ by: "customer", at: ISO, text: "Voice note", pic: VN, aud: 42 }] }] }) });
  try {
    await vn.work.quiet();
    await unlockPage(vn.w, vn.work, vn.slipPass);
    await vn.click(byAct(vn.d, "nav.customers")); await vn.click(byAct(vn.d, "part.customers.messages")); await vn.click(byAct(vn.d, "chat.open", U1)); await vn.work.quiet();
    await vn.click(byAct(vn.d, "chat.line", "c:" + ISO));
    states.push(["a voice note of theirs, its menu open", actAudit(vn.d)]);
  } finally { vn.w.close(); }
  return states;
}

/* the acts docs/STATEMENTS.md tabulates: the rows of the table under its data-act heading */
export function docActs() {
  const docs = readFileSync(new URL("../docs/STATEMENTS.md", import.meta.url), "utf8");
  const from = docs.indexOf("### Every Salt Admin control has a stable name"), to = from < 0 ? -1 : docs.indexOf("\n## ", from);
  return from < 0 || to < 0 ? null : [...docs.slice(from, to).matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]);
}
/* a window is named by its starting hour, which the clock decides; the Cancel retained input beside a button is its button's act and .cancel-retained */
const tabulated = (act) => (/[.]cancel-retained$/.test(act) ? null : act.replace(/^order[.]window-\d\d$/, "order.window-<hh>"));

export async function run({ ok, pageWork }) {
  const states = await auditStates({ pageWork });
  const lacking = states.flatMap(([name, a]) => a.missing.map((m) => name + ": " + m));
  const clashing = states.flatMap(([name, a]) => a.clashes.map((m) => name + ": " + m));
  const drawn = new Set(states.flatMap(([, a]) => [...a.acts]).map(tabulated).filter(Boolean));
  const busiest = states.find(([name]) => name === "the busy page")[1].controls;
  ok(busiest > 300 && states.every(([, a]) => a.controls > 100) && lacking.length === 0,
    "every control on Salt Admin, drawn as the maker harness draws its busiest day, carries a non-empty data-act ("
      + states.map(([name, a]) => name + ": " + a.controls).join(", ") + ")" + (lacking.length ? ", and these do not: " + JSON.stringify(lacking) : ""));
  ok(clashing.length === 0, "no two controls in one card share an act unless they are the same control drawn twice"
    + (clashing.length ? ": " + JSON.stringify(clashing) : ""));
  const listed = docActs() || [], dupes = listed.filter((x, i) => listed.indexOf(x) !== i);
  const absent = [...drawn].filter((x) => !listed.includes(x)), stale = listed.filter((x) => !drawn.has(x));
  ok(listed.length > 200 && dupes.length === 0 && absent.length === 0 && stale.length === 0,
    "the table of acts in docs/STATEMENTS.md names exactly the acts the page draws (" + listed.length + ")"
      + (absent.length ? ", not in the table: " + JSON.stringify(absent) : "") + (stale.length ? ", in the table and not drawn: " + JSON.stringify(stale) : "")
      + (dupes.length ? ", twice: " + JSON.stringify(dupes) : ""));
}

/* a day and an hour (Salt Admin's When and Hour, makerHours2): the day picked, then the hour, as a person picks them; '' is no hour */
export function pickHour(w, root, act, slot, key) {
  const one = (a) => [...root.querySelectorAll('[data-act="' + a + '"]')].find((n) => key === undefined || n.getAttribute("data-key") === key), day = one(act + "-day"), set = (c, v) => { c.value = v; c.dispatchEvent(new w.Event("change", { bubbles: true })); };
  set(day, slot ? slot.slice(0, 10) : ""); if (slot && one(act).value !== slot) set(one(act), slot);
  return one(act).value;
}
