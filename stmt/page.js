/* stmt/page.js: THE ONE PAGE A CUSTOMER SEES.
 *
 * ONE LANDING PAGE FOR EVERY ACCOUNT, not one address per customer. The QR on a statement opens
 * this page with the username already filled in; the password comes by another channel. A
 * customer who types the address by hand fills in both. Nothing about which account is being
 * opened is in the URL path, so there is no per-account address to pass around or to walk.
 *
 * THE DECRYPTION HAPPENS HERE, IN THE BROWSER, AND THE PASSWORD NEVER LEAVES IT except as a
 * verifier check. The Worker returns {v,salt,iv,ct} and cannot read it: it holds no key, only a
 * hash it uses to decide whether to hand the envelope over at all. So a mistake in the route
 * leaks ciphertext, which is nothing, rather than a customer's account.
 *
 * WHAT IS INSIDE THE ENVELOPE IS EVERY STATEMENT THE CUSTOMER HAS EVER HAD, newest first, as one
 * JSON bundle: one live password a month, and it opens this month and every month before it.
 * The page draws a strip of issue dates and shows one at a time.
 *
 * THREE THINGS BEHIND THE ONE PASSWORD: the statements, a price
 * list, and an order. The price list is a second sealed document beside the live statement, opened
 * with the same content key and written by the same deploy (tools/pricelist.mjs says how it is
 * priced). The order goes to the site's own store on a session the Worker minted with the
 * password (stmt/orders.js says how it moves), and the page follows it: every ten seconds while
 * the page is open, and by a push to the phone when it is not. Payment is offered only once the
 * owner has said the order is ready, and the page draws the code or the numbers itself, from what
 * its own Worker answers at GET /pay/accounts, and links nowhere.
 *
 * THREE MINUTES, NOT TEN, and the lock is a privacy lock rather than an access control. Once
 * the page has been open the reader can screenshot it, and once the envelope has been fetched
 * a copy exists. What the timer prevents is the ordinary thing: a phone put down on a table
 * with an account still on it. The password opens it again as often as they like. The lock also
 * forgets the session, so nothing can be ordered from a page that has locked.
 */
/* The GENERATED stylesheet, not tools/stmt-style.mjs. That module reads design/
   with node:fs, and a Worker has no filesystem. `node tools/stmt-style.mjs --sync` writes
   this file and CI runs --check, so there is still one source. */
/* the page wears Ambient whole (its tokens, ambient.css, ambient.js and the icon sprite) and the site's own
   layer, design/site.css; no page of the site carries a face */
import { AMB_TOKENS, AMB_CSS, AMB_JS, AMB_ICONS, AMB_THEME, SITE_CSS } from "./statement-css.js";
import { PAY_ACCOUNTS } from "./pay.js";
import { OWNER_JS } from "./owner.js";
import { MAX_OPEN, OPEN_STATES, WANT_DAYS } from "./orders.js";
import { slotSpan, slotsOn, START, slotStart, startNeed, startedAt, payBy, slotKept, slotLoad, slotsFull } from "./window.js";
import { openParts } from "./hours.js";
import { PLACE_LINK_JS } from "./place-link.js";
import GEO_ENGINE from "./geo.js";
import { FEE, feePeak, feePeakFor, feeRate, feeOf } from "./fee.js";
import DEVICE_ENGINE from "./device.js";
import LOOK_ENGINE from "./look.js";
import LINK_ENGINE from "./links.js";
import TALLY_ENGINE from "./tally.js";
import { TEST_USERS, TEST_PASS } from "./testfix.js";
import { EN, WORDS, fill, fillHtml, unitsIn } from "./words.js";
import { AT_VERSION } from "./version.js";
import { STMT_SEAL_JS } from "./stmt-seal.js";

/* THE THREE-MINUTE LOCK IS GONE. It was a privacy lock for a
   phone left on a table; he asked for a page that stays signed in and a button that leaves. What
   replaced it is Remember me and Log out, which say what they do. */
export const POLL_MS = 10000;
/* Step 7: the account's thread is read this often while its Sheet is open and the page is showing, and never otherwise
   (his "live enough to the second", met by a fast read rather than a socket) */
export const THREAD_POLL_MS = 2000;
/* THE TEST SURFACE: a practice view re-reads every 2 seconds, so a tap in one pane shows in the other at once */
export const TEST_POLL_MS = 2000;

/* the page's own layer is empty; every rule something still draws is in design/site.css (the end pass) */
const PAGE_CSS = ``;

const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* THE GUEST BOARD. A referral link opens this and nothing else: one
   tier's board prices, no statement, no order, no account, no sign-in. It is a page of numbers he
   would otherwise print, so it is SERVER-RENDERED AND CARRIES NO SCRIPT AT ALL -- its CSP forbids
   script outright rather than allowing a nonce, which is the strongest thing that can be said about
   a page and is free here because there is nothing for a script to do.

   A ONE-TIER PRODUCT SAYS SO. Oil has no Tier 1, so a Tier 1 link shows oil at its only price; the
   line says that rather than leaving him to wonder whether the guest was quoted a discount. */
/* the marks are stmt/marks.js; every reader of them goes on asking this file */
import { PSYM, RING, PSHAPE, PFAM, BOOK_INDEX, PVAR, famOf, pvarOf, pvarParts, MON3, psymSvg, mtileSvg, markThumbHtml } from "./marks.js";
export { PSYM, PSHAPE, PFAM, BOOK_INDEX, PVAR, famOf, pvarOf, pvarParts, MON3, psymSvg, mtileSvg, markThumbHtml };
/* S4 4.9: ONE DELIVERY SENTENCE, wherever the charge is explained (the plan's words, his "all recommended"):
   Prices, the check before Place, and a guest's board. It replaces three wordings, one of which ("quoted when you order")
   was never true: the charge is set when he confirms the order, and only then. */
export const DELIVERY = EN["deliv"];
/** A size in words, units above one and unit at one (S4). The one copy: a guest's board calls it here, and the page's own
 *  script is served its source, so the two cannot drift apart. */
export function unitsOf(q, u) { return unitsIn(EN["unit.one"], EN["unit.many"], q, u); }

/* ---- THE MARKS A SCREEN DRAWS BESIDE ITS WORDS ------------------------------------
   The app's ring, the three things inside it, and the phone's own controls (the menu's dots, Share, Add to
   Home Screen, Paste, an install mark), drawn inline in the product marks' own hairline manner and never
   loaded, so a phone set to another language still matches the picture. */
/* THE APP'S OWN RING is not a book's: the mark on the door, the link page, One step to finish and the rail keeps
   the proportion of the home-screen icon (tools/stmt-icon.mjs); the book's Ring alone is larger */
const APP_RING = 'M12 4.2 A7.8 7.8 0 1 1 11.99 4.2 Z';
const GLYPH = {
  ring: APP_RING,
  home: "M4 10.6 L12 4 L20 10.6 V20 H14.6 V14.4 H9.4 V20 H4 Z",
  prices: "M3.8 12.6 V4.3 H12.1 L20.2 12.4 L12.4 20.2 Z M9.7 8.6 A1.5 1.5 0 1 1 6.7 8.6 A1.5 1.5 0 1 1 9.7 8.6 Z",
  orders: "M6.5 3.5 H17.5 V20.5 L15.3 19.2 L13.1 20.5 L10.9 19.2 L8.7 20.5 L6.5 19.2 Z M9.5 8 H14.5 M9.5 11.5 H14.5 M9.5 15 H12.5",
  dots: "M5.1 12 A1.4 1.4 0 1 0 7.9 12 A1.4 1.4 0 1 0 5.1 12 Z M10.6 12 A1.4 1.4 0 1 0 13.4 12 A1.4 1.4 0 1 0 10.6 12 Z M16.1 12 A1.4 1.4 0 1 0 18.9 12 A1.4 1.4 0 1 0 16.1 12 Z",
  close: "M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5",
  share: "M12 3.6 V14.4 M8.3 7.2 L12 3.6 L15.7 7.2 M8.6 10.4 H6.6 V20.4 H17.4 V10.4 H15.4",
  addsq: "M8.2 4.6 H15.8 A3.6 3.6 0 0 1 19.4 8.2 V15.8 A3.6 3.6 0 0 1 15.8 19.4 H8.2 A3.6 3.6 0 0 1 4.6 15.8 V8.2 A3.6 3.6 0 0 1 8.2 4.6 Z M12 8.4 V15.6 M8.4 12 H15.6",
  install: "M12 4 V14.6 M8 10.8 L12 14.8 L16 10.8 M5 16.6 V19.6 H19 V16.6",
  menu: "M4.5 7 H19.5 M4.5 12 H19.5 M4.5 17 H19.5",
  paste: "M7.6 4.8 H16.4 A2 2 0 0 1 18.4 6.8 V18.4 A2 2 0 0 1 16.4 20.4 H7.6 A2 2 0 0 1 5.6 18.4 V6.8 A2 2 0 0 1 7.6 4.8 Z M9.2 4.8 V3.4 H14.8 V4.8 M9 10.2 H15 M9 13.6 H15 M9 17 H12.6",
  bank: "M3.8 9.4 L12 4.6 L20.2 9.4 Z M5.8 10.6 V16.8 M9.9 10.6 V16.8 M14.1 10.6 V16.8 M18.2 10.6 V16.8 M3.8 19.4 H20.2",
  qr: "M4.2 4.2 H10 V10 H4.2 Z M14 4.2 H19.8 V10 H14 Z M4.2 14 H10 V19.8 H4.2 Z M14 14 H16.4 V16.4 H14 Z M17.6 17.6 H19.8 V19.8 H17.6 Z M14 17.6 V19.8 M17.6 14 H19.8",
  jompay: "M6.2 3.8 H17.8 V20.2 L15.9 18.9 L14 20.2 L12 18.9 L10 20.2 L8.1 18.9 L6.2 20.2 Z M9 8.2 H15 M9 11.4 H15 M9 14.6 H12.6",
  cash: "M3.6 7 H20.4 V17 H3.6 Z M12 9.6 A2.4 2.4 0 1 1 12 14.4 A2.4 2.4 0 1 1 12 9.6 Z M6.4 12 H7.4 M16.6 12 H17.6",
  copy: "M10.6 8.6 H17.4 A2 2 0 0 1 19.4 10.6 V17.4 A2 2 0 0 1 17.4 19.4 H10.6 A2 2 0 0 1 8.6 17.4 V10.6 A2 2 0 0 1 10.6 8.6 Z M15.4 8.6 V6.6 A2 2 0 0 0 13.4 4.6 H6.6 A2 2 0 0 0 4.6 6.6 V13.4 A2 2 0 0 0 6.6 15.4 H8.6",
  vdots: "M10.6 6.5 A1.4 1.4 0 1 0 13.4 6.5 A1.4 1.4 0 1 0 10.6 6.5 Z M10.6 12 A1.4 1.4 0 1 0 13.4 12 A1.4 1.4 0 1 0 10.6 12 Z M10.6 17.5 A1.4 1.4 0 1 0 13.4 17.5 A1.4 1.4 0 1 0 10.6 17.5 Z",
  /* Step 1b: the bell in the saved app's header */
  bell: "M12 4.2 A5.4 5.4 0 0 1 17.4 9.6 V13.8 L19.2 17 H4.8 L6.6 13.8 V9.6 A5.4 5.4 0 0 1 12 4.2 Z M10 19.2 A2 2 0 0 0 14 19.2",
  star: "M12 3.6 L14.5 9 L20.3 9.6 L15.9 13.5 L17.2 19.3 L12 16.3 L6.8 19.3 L8.1 13.5 L3.7 9.6 L9.5 9 Z",
  /* Counter Batch C: a Help row's chevron, turned down while it is open */
  next: "M9 5.5 L15.5 12 L9 18.5",
};
const FILLED = { dots: true, vdots: true };
/* S13 13.3: the mark as markup from the marks it is given, so the page's script draws a mark in a sentence it re-words
   exactly as this does (its source is served to it) */
function glyphOf(marks, filled, name, px) {
  var paint = filled[name] ? 'fill="currentColor" stroke="none"' : 'fill="none" stroke="currentColor" stroke-width="1.4"';
  return '<svg class="psym glyph" viewBox="0 0 24 24" width="' + px + '" height="' + px + '" aria-hidden="true" focusable="false">'
    + '<path d="' + marks[name] + '" ' + paint + ' stroke-linejoin="round" stroke-linecap="round"/></svg>';
}
export function glyphSvg(name, px) { return glyphOf(GLYPH, FILLED, name, px); }

/* ---- S13 13.3: THE WORDS OF THE MARKUP ARE THE TABLE'S (stmt/words.js) ---------------------
   Each keyed element carries its key (data-w, and data-gs for the size of a mark in it; data-wl an aria-label, data-wp a
   placeholder, data-wa an alt), so the script words it again in the reader's language. The page is served in English,
   and a {dev} is the phone's word until the script says which device it is. */
function slotsAt(px) {
  const s = { dev: '<span class="dev">phone</span>' };
  for (const n of Object.keys(GLYPH)) s[n] = glyphSvg(n, px);
  return s;
}
const wd = (k, px) => fillHtml(EN[k], slotsAt(px || 22), "en");
/* an element whose words are a key's: <tag attrs data-w="k">words</tag> */
const wt = (tag, attrs, k, px) => "<" + tag + (attrs ? " " + attrs : "") + ' data-w="' + k + '"' + (px ? ' data-gs="' + px + '"' : "") + ">" + wd(k, px) + "</" + tag + ">";
const wl = (k) => ' aria-label="' + esc(EN[k]) + '" data-wl="' + k + '"';
/* whose account it is: the username is a slot, filled by the script (data-who) */

/* every Sheet of the Counter's account is the system's, a native dialog in the page's own theme with a close circle;
   the page's script shows and hides it (sheetUp, sheetDown: `hidden` stays the page's own word for shut, as it was with the scrim), and its own back-stack
   closes it. ambSheet writes one: its id, its title's id and words, its close's id, the body, and a class. */
const ambSheet = (id, tid, cid, titleHtml, body, cls) => '<dialog id="' + id + '" class="amb-sheet' + (cls ? " " + cls : "") + '" role="dialog" aria-modal="true" aria-labelledby="' + tid
  + '" tabindex="-1" hidden><div class="amb-sheet__head">' + titleHtml + '<button type="button" class="amb-circle" id="' + cid + '"' + wl("x.close") + ">" + AMB.glyph("close") + "</button></div>"
  + body + "</dialog>";
const sheetTitle = (tid, k) => wt("h2", 'class="amb-sheet__title" id="' + tid + '"', k);
/* S3 3.5: A REMEMBERED PHONE DRAWS THIS, NOT THE DOOR, while it opens; and when a session lapses with nothing
   remembered, a Sheet says so over whatever they were doing, and the door's own form moves into it. */
function signedOutSheet() {
  /* the remembered phone's opening is one shell of the system, the app name a glass chip over its one line */
  return '<div id="opening" class="amb-shell" hidden><main class="amb-screen"' + AT_VERSION + '><header class="amb-hero amb-hero--compact amb-mesh">'
    + wt("span", 'class="amb-chip amb-chip--glass"', "door.app") + wt("h1", 'class="amb-hero__title" role="status"', "open.lead") + "</header></main></div>"
    + ambSheet("outSheet", "outT", "outX", sheetTitle("outT", "out.h"), '<div class="amb-sheet__body">' + wt("p", "", "out.p") + '<div id="outForm"></div></div>');
}

/* S3 3.8: ONE PHONE, ONE REMEMBERED ACCOUNT. Signing in as another account over a remembered one asks first,
   beside the control that was tapped, which moves here when asked. */
function replaceAsk() {
  /* a notice with its words, then the two answers as the system's pills, Replace the solid one */
  return '<div id="askRep" class="ask amb-stack" role="group" aria-labelledby="askRepT" hidden>'
    + '<div class="amb-notice">' + AMB.glyph("info") + '<span id="askRepT"></span></div>'
    + wt("button", 'class="amb-pill amb-pill--block" id="askYes" type="button"', "rep.yes")
    + '<button class="amb-pill amb-pill--quiet amb-pill--block" id="askNo" type="button"></button></div>';
}

/* S3 3.10: OPTIONAL HOME SCREEN INSTALL. A browser session can be used as-is. In Account > This device,
   the optional install guide carries an iPhone's sign-in across to the app's separate storage. */
function keepPage() {
  /* the guide is the system's parts, its code a field of its own and Copy a quiet pill */
  return '<section id="keepCard" class="keeppage" aria-labelledby="keepHead" hidden>'
    + wt("h3", 'class="amb-section" id="keepHead"', "keep.h")
    + wt("p", 'class="amb-basis" id="keepLead"', "keep.lead")
    + '<div id="keepIos" hidden><ol class="keepsteps">'
    + "<li>" + wt("span", "", "keep.s1", 22) + "</li>"
    + "<li>" + wt("span", "", "keep.s2", 22) + "</li>"
    + "<li>" + wt("span", "", "keep.s3", 22) + "</li></ol>"
    + '<label class="amb-field" for="keepCode">' + wt("span", 'class="amb-field__label"', "keep.code")
    + '<input class="amb-input amb-input--code" id="keepCode" type="text" readonly value="" aria-describedby="keepHint">'
    + wt("span", 'class="amb-field__hint" id="keepHint"', "keep.small") + "</label>"
    + wt("button", 'class="amb-pill amb-pill--quiet" id="keepCopy" type="button" disabled', "code.copy")
    + '<p class="msg" id="keepMsg" role="status" aria-live="polite"></p></div>'
    /* S3 3.12: the browser's own Install where it offers one; else that browser's own marks, drawn */
    + wt("button", 'class="amb-pill amb-pill--quiet" id="keepInstall" type="button" hidden', "keep.install")
    + wt("p", 'class="kline" id="keepSam" hidden', "keep.sam", 22)
    + wt("p", 'class="kline" id="keepDesk" hidden', "keep.desk", 22)
    /* S3 fix: an Android browser that offers no install, or whose offer was turned down, is shown its own menu's mark */
    + wt("p", 'class="kline" id="keepDroid" hidden', "keep.droid", 22)
    /* Edge and Firefox on Android, and Safari on a Mac, each told its own line */
    + wt("p", 'class="kline" id="keepEdge" hidden', "keep.edge", 22)
    + wt("p", 'class="kline" id="keepFox" hidden', "keep.fox", 22)
    + wt("p", 'class="kline" id="keepMac" hidden', "keep.mac", 22)
    + "</section>";
}
/* THIS DEVICE, in Account, ONE CARD: its notifications (drawDevice, where the bell's plain tap lands), the Look, signing
   out of this one, the customer's one Log out (#lock), then the account's phones and computers with Sign in another device and
   Sign out other devices in #devSlot (drawDev) and the optional Home Screen install guide.
   The card sits above the statement, so what a device is asked for is first and Sign out is within a thumb of the top; every
   control keeps its id, request and behaviour. Sign out is a tap and a tap again (the page's script, lockEl). */
/* HELP under Account, after This device, four questions each a native details row on
   the order's own fold pattern, its summary 44px with the chevron, closed until tapped; the owner approved the answers. On every
   customer's Account, the test accounts' included; never on Salt Admin's Account.
   Owner true draws the same four, read only, on Salt Admin's Shop > Hours, so the owner reads what the
   customer is told beside the hours that answer it; the words are the same keys, nothing there edits them. */
/* on Salt Admin each question is Ambient's disclosure row in the settings list, one open at a time
   (the group's own name, shop-help), its chevron turning; the old classes stay beside Ambient's as the checks' hooks. The customer's card is place D's. */
function helpCard(owner) {
  /* the customer's four are the same disclosure rows in a settings list, one open at a time, in a group of their own (account-help) */
  const g = owner ? "shop-help" : "account-help";
  const row = (k) => '<li><details class="amb-disclose ahelp__q" name="' + g + '"><summary class="amb-setting ahelp__sum"' + (owner ? ' data-act="shop.help.' + k + '"' : "") + ">"
    + wt("span", 'class="amb-setting__name ahelp__t"', "help." + k)
    + '<svg class="amb-icon amb-icon--sm amb-disclose__mark" aria-hidden="true"><use href="#amb-chevron"/></svg></summary>'
    + wt("p", 'class="amb-disclose__text ahelp__a"', "help." + k + "A") + "</details></li>";
  const rows = ["pay", "deliv", "coll", "change"].map(row).join("");
  return '<section id="' + (owner ? "mHelp" : "aHelp") + '" class="ahelp" aria-labelledby="' + (owner ? "mHelpH" : "helpH") + '"' + (owner ? ' data-in="shop.help"' : "") + ">"
    + (owner ? '<h2 id="mHelpH" class="amb-vh">Help</h2>' : wt("h2", 'class="amb-section" id="helpH"', "help.h"))
    + '<div class="amb-settings"><ul class="amb-settings__list">' + rows + "</ul>"
    + (owner ? '<p class="amb-settings__foot">What a customer reads under Account, Help.</p>' : "") + "</div></section>";
}
function thisDevice() {
  /* This device is a group of settings, a name and one control a row; Sign out is the group's last row, the system's danger action,
     and still a tap and a tap again on the one control. The one list is #devRows: the settings (notifications, the saved app), then the other devices and the ways in, then Sign out; #devSlot holds the line under them. */
  return '<section id="thisDevice" class="devcard" aria-labelledby="devH" hidden>'
    + wt("h2", 'class="amb-section" id="devH"', "dev.h")
    /* one group, one list: the settings (drawDevice), the other devices and the account's ways in (drawDev), then Sign out last */
    + '<div class="amb-settings devlist"><ul class="amb-settings__list" id="devRows">'
    + '<li class="devout"><button type="button" class="amb-action amb-action--danger" id="lock" aria-live="polite">'
    + wt("span", 'id="lockT"', "dev.out") + "</button></li></ul></div>"
    + '<p class="msg devnote" id="devNote" role="status"></p>'
    + '<div id="devSlot"></div>' + keepPage()
    + "</section>";
}
/* THE ONE UNLOCK of Salt Admin, owner only. Shop > This device holds its state and its Unlock or Lock; the Sheet is
   the one field (stmt/owner.js, makerVaultUnlock), opened from here and from every place that says Locked. The field is never in a form and never remembered. */
function vaultRow() {
  /* every row the same shape, a name and one control.
     Show names is a Switch like the others: turned on it asks for the password in the one Sheet, as a phone asks for its code; on, the names
     show; turned off, they lock again */
  return '<li><label id="vaultRow" class="amb-setting"><span class="amb-setting__name" id="vaultH">Show names</span>'
    + '<span id="vaultState" class="amb-vh" role="status">Locked</span>'
    + '<input type="checkbox" class="amb-switch" role="switch" aria-labelledby="vaultH" id="vaultSwitch" data-act="vault.switch"></label></li>';
}
/* FACE OR FINGERPRINT, a Switch under Show names, in place of the vault password, owner only and never on the test surface. It stands hidden until
   this browser says it has a built-in authenticator (stmt/owner.js bioWake). On asks for the password once in the one Sheet and seals it
   with a passkey (stmt/owner.js says how); off forgets it on this phone. */
function bioRow() {
  return '<li id="bioRow" hidden><label class="amb-setting"><span class="amb-setting__name" id="bioH">Face or fingerprint</span>'
    + '<span id="bioState" class="amb-vh" role="status">Off</span>'
    + '<input type="checkbox" class="amb-switch" role="switch" aria-labelledby="bioH" id="bioSwitch" data-act="vault.bio-switch"></label></li>';
}
/* BACKUP CHECK, owner only and never on the test surface: a row opening the Sheet that opens one
   sealed copy on this phone with the key file and the one unlock, every table counted and checked, nothing opened sent (stmt/owner.js backupSheet). */
function backupRow() {
  return '<li><button type="button" class="amb-setting" data-act="backup.sheet"><span class="amb-setting__name">Backup check</span>' + AMB.glyph("next", "sm") + "</button></li>";
}
/* SALT ADMIN'S OWN NOTIFICATIONS, owner only, Shop > This device. A tap turns them on (the
   browser's question is asked from that tap alone) and a second control turns them off; the state is what this phone holds. Never on the test surface. */
function alertRow() {
  /* one Switch, coloured when on; Turn on and Turn off stay, hidden, and the Switch presses the one that applies */
  return '<li id="alertRow"><label class="amb-setting"><span class="amb-setting__name" id="alertH">Notifications</span>'
    + '<span id="alertState" class="amb-vh" role="status">Off</span>'
    + '<input type="checkbox" class="amb-switch" role="switch" aria-labelledby="alertH" id="alertSwitch" data-act="alerts.switch"></label>'
    + '<button type="button" id="alertOn" data-act="alerts.on" hidden>Turn on</button>'
    + '<button type="button" id="alertOff" data-act="alerts.off" hidden>Turn off</button></li>'
    /* one banner to this phone alone, offered while they are on */
    + '<li id="alertTestRow" hidden><button type="button" class="amb-action" id="alertTest" data-act="alerts.test">Send a test</button></li>'
    /* which alerts ring this phone, and in what words: its sheet (stmt/owner.js alertSheet) */
    + '<li id="alertPickRow" hidden><button type="button" class="amb-setting" id="alertPick" data-act="alerts.choose"><span class="amb-setting__name">Alerts and wording</span>'
    + '<span class="amb-setting__value" id="alertPickVal"></span>' + AMB.glyph("next", "sm") + "</button></li>";
}
function vaultSheet() {
  /* the names Sheet is the system's, a field and its two answers, Unlock the solid one */
  const body = '<div class="amb-sheet__body"><p class="amb-basis" id="vaultBasis">One password shows names, places and slips on this phone for 30 minutes.</p>'
    /* face or fingerprint, shown where this phone has saved it (Use, quiet, beside the password) or while it is being saved (Save, Finish: the one solid pill) */
    + '<button type="button" class="amb-pill amb-pill--quiet amb-pill--block" id="vaultBio" data-act="vault.bio" hidden>Use face or fingerprint</button>'
    /* the vault's password is digits only, so a phone shows its number pad (inputmode; pattern says digits to a browser that reads it), still masked */
    + '<div class="amb-field" id="vaultField"><label class="amb-field__label" for="vaultPass">Password for names and places</label>'
    + '<span class="amb-peek"><input class="amb-input" id="vaultPass" type="password" autocomplete="off" inputmode="numeric" pattern="[0-9]*" enterkeyhint="go" autocapitalize="none" autocorrect="off" spellcheck="false" data-act="vault.passphrase">'
    + '<button type="button" class="amb-peek__eye" id="vaultEye" data-act="vault.show" aria-pressed="false" aria-label="Show the password">' + AMB.glyph("eye") + "</button></span></div>"
    + '<p class="msg" id="vaultSay" role="status" aria-live="polite"></p>'
    + '<button type="button" class="amb-pill amb-pill--block" id="vaultGo" data-act="vault.open">Unlock</button>'
    + '<button type="button" class="amb-pill amb-pill--quiet amb-pill--block" id="vaultKeep" data-act="vault.cancel">Not now</button></div>';
  return ambSheet("vaultSheet", "vaultT", "vaultX", '<h2 class="amb-sheet__title" id="vaultT">Unlock names and places</h2>', body, "asheet vaultsheet").replace('id="vaultX"', 'id="vaultX" data-act="vault.close"');
}
/* Step 1b (his Q3, his sentences 3.1 and 3.3): THE BELL, in the saved app's header on every view. Until notifications
   are on it is marked and its call sits beside it; a tap on either asks (the ask is still a tap: iOS requires one).
   Once on, the call goes and the bell stays, plain, opening This device's notifications row */
/* the bell is a circle in the shell's app bar and its call a glass chip beside it, the app bar's only
   two parts. The circle draws Ambient's bell, and the call is the app bar's own call (amb-pill--bar), first, its words two
   ("Turn on", bell.short) and its name the whole sentence (bell.call); it is hidden once notifications are on, so the bell stands alone. */
/* the bell and its call end the status row, so no room is kept over the title for an app bar */
function bellBox() {
  /* one control at a time, the call with the bell's glyph while they are off, the plain bell once on */
  return '<div id="bellBox" class="amb-status__end" hidden>'
    + '<button type="button" class="amb-pill amb-pill--quiet" id="bellCall"' + wl("bell.call") + ">" + AMB.glyph("bell", "sm") + wt("span", "", "bell.short") + "</button>"
    + '<button type="button" class="amb-circle amb-circle--plain" id="bell"' + wl("bell.on") + " hidden>" + AMB.glyph("bell") + "</button></div>";
}
/* refused on this phone: its own Settings steps, and the bell to tap again once they are on */
function bellSheet() {
  return ambSheet("bellSheet", "bellT", "bellX", sheetTitle("bellT", "bell.h"),
    '<div class="amb-sheet__body">' + wt("p", "", "bell.lead")
    + wt("p", 'id="bellIos" hidden', "bell.ios") + wt("p", 'id="bellDroid" hidden', "bell.droid") + wt("p", 'id="bellDesk" hidden', "bell.desk")
    + wt("button", 'class="amb-pill amb-pill--block" id="bellDone" type="button"', "bell.done") + "</div>");
}

/* S6 6.4: THE PAY SHEET (his D8 as amended). One Sheet for every Pay; the script fills its body and its foot. */
function paySheet() {
  /* the body and the foot are the script's; the foot is the Sheet's last child, the one solid action */
  return ambSheet("paySheet", "payT", "payX", sheetTitle("payT", "pay.h"), '<div class="amb-sheet__body" id="payBody"></div><div class="amb-sheet__foot" id="payFoot"></div>', "paysheet");
}
/* S9 9.9, HIS D2: the Sheet that signs in another device from This device, its code minted as it opens so Copy is a tap
   of its own, and a QR that opens Salt Counter on the other device's camera, where the code is typed. The QR carries the
   address alone: a key in an address signs a browser tab in only when his counter minted it (S3), so an address one
   customer sends another never signs the other in. */
/* Step 7: THE ACCOUNT'S THREAD, in a Sheet of its own: the lines as a log, the composer at its foot */
function threadSheet() {
  /* the account's thread is the system's Thread and Compose, the lines drawn in #thLog (an ol.amb-thread), the composer under them */
  return ambSheet("thSheet", "thT", "thX", sheetTitle("thT", "th.title"),
    /* AA10-KUL idea 4: Counter is here, Ambient's thread head straight before the lines: the name they write to, and under it Here now,
       his usual reply time or when the Counter opens (hereDraw); hidden while there is nothing to say */
    '<div class="amb-sheet__body" id="thBody"><header class="amb-thread__head" id="thHead" hidden><div class="amb-thread__who">'
    + wt("h3", 'class="amb-thread__title"', "th.who") + '<p class="amb-thread__sub" id="thHere"></p></div></header>'
    + '<ol class="amb-thread" id="thLog" role="log"' + wl("th.aria") + "></ol>"
    /* chat step 5: Typing while he writes on their messages (typingDraw), straight after the lines (Ambient 0.7.65) */
    + '<p class="amb-thread__typing" id="thTyping" role="status" data-typing="thread"></p>'
    + '<form class="amb-compose" id="thForm">'
    /* chat step 2a: the line a reply answers, filled by the script (thRefDraw), first in the box */
    + '<p class="amb-compose__ref" id="thRef" hidden><span class="amb-compose__ref-text" id="thRefT"></span>'
    + '<button type="button" class="amb-circle" id="thRefX"' + wl("msg.reCancel") + ">" + AMB.glyph("close") + "</button></p>"
    /* chat step 3: the circle that adds a photo, straight before the field, shown by the script once his key is filed (thPicDraw); the phone's own picker beside it, hidden */
    /* chat step 5 (files both ways): one circle that attaches, its menu of Photos and PDF opening over the box (Ambient 0.7.72) */
    + '<div class="amb-menu-at" id="thPicAt" hidden><button type="button" class="amb-circle amb-compose__add" id="thPic" aria-expanded="false" aria-controls="thAttach"' + wl("msg.attach") + ">" + AMB.glyph("plus") + "</button>"
    + '<div class="amb-menu" id="thAttach" hidden><button type="button" class="amb-menu__item" id="thAttachPic" data-attach="pic">' + AMB.glyph("image") + wt("span", "", "msg.attachPhotos") + "</button>"
    + '<button type="button" class="amb-menu__item" id="thAttachDoc" data-attach="doc">' + AMB.glyph("doc") + wt("span", "", "msg.attachPdf") + "</button></div></div>"
    + '<input class="amb-input" id="thIn" type="text" autocomplete="off" enterkeyhint="send"'
    + ' placeholder="' + esc(EN["th.ph"]) + '" data-wp="th.ph"' + wl("th.ph") + ">"
    + '<button type="submit" class="amb-circle amb-circle--lg"' + wl("msg.send") + ">" + AMB.glyph("send") + wt("span", 'class="amb-vh"', "msg.send") + "</button>"
    + '<input type="file" id="thPicIn" accept="image/*" multiple hidden><input type="file" id="thDocIn" accept="application/pdf,.pdf" hidden></form>'
    + '<p class="msg" id="thSaid" role="status" hidden></p></div>', "thsheet");
}
/* plan version 7 (7c): THE FULL STATEMENT, the live document whole in a Sheet of its own; Account keeps the money and this button */
function fullSheet() {
  return ambSheet("fsSheet", "fsT", "fsX", sheetTitle("fsT", "acct.full"),
    '<div class="amb-sheet__body" id="fsBody"><div id="fsMf" class="mfil" hidden></div><p class="mfnote" id="fsNote" role="status"></p><div id="fsOut" class="amb-stack"></div></div>', "amb-sheet--full");
}
function devSheet() {
  /* the hand-over is the system's code frame (the QR the Worker minted, framed and never redrawn) and a field holding the eight symbols */
  return ambSheet("devSheet", "devT", "devX", sheetTitle("devT", "dev.another"),
    '<div class="amb-sheet__body">' + wt("p", "", "dev.scan")
    + '<figure class="amb-codeframe" id="devQr" hidden><div class="amb-codeframe__field"><img id="devQrImg" alt="' + esc(EN["dev.qrAlt"]) + '" data-wa="dev.qrAlt" width="180" height="180"></div>'
    + wt("figcaption", 'class="amb-codeframe__caption"', "dev.qrCap") + "</figure>"
    + '<label class="amb-field" for="devCode">' + wt("span", 'class="amb-field__label"', "dev.code")
    + '<input class="amb-input amb-input--code" id="devCode" type="text" readonly value="" aria-describedby="devHint">'
    + wt("span", 'class="amb-field__hint" id="devHint"', "code.once") + "</label>"
    + '<p class="msg" id="devMsg" role="status" aria-live="polite"></p>'
    + wt("button", 'class="amb-pill amb-pill--block" id="devCopy" type="button" disabled', "code.copy") + "</div>");
}

/* S3 3.11: ONE STEP TO FINISH. The saved app starts at /app with storage of its own: a key carried by Paste, or the
   eight symbols typed, brings the sign-in across, and the help says the true way to get one. */
function codeScreen() {
  /* ONE STEP TO FINISH is one shell, as the door is: its hero over a column holding the one solid Paste, the
     system's one-time code field (one field for the eight symbols; the device can fill it, a code pasted with its spaces lands whole), the other way in
     and the help. In the signed-out Sheet the shell gives up its hero and its height (site.css) and is the form's own box. */
  return '<div id="codeBox" class="amb-shell" hidden><main class="amb-screen"' + AT_VERSION + '>'
    + '<header class="amb-hero amb-hero--compact amb-mesh">' + wt("h1", 'class="amb-hero__title" id="codeH"', "code.h")
    + wt("p", 'class="amb-hero__sub" id="codeLead"', "code.lead") + "</header>"
    + '<div class="amb-stack gcol">'
    + wt("button", 'class="amb-pill amb-pill--block" id="codePaste" type="button"', "code.paste", 20)
    + '<label class="amb-field" for="codeIn">' + wt("span", 'class="amb-field__label"', "code.or")
    + '<input class="amb-input amb-input--code" id="codeIn" type="text" placeholder="XXXX XXXX" '
    + 'autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-describedby="codeHint">'
    + wt("span", 'class="amb-field__hint" id="codeHint"', "code.hint") + "</label>"
    + '<p class="msg" id="codeMsg" role="status" aria-live="polite"></p>'
    + wt("button", 'class="amb-pill amb-pill--quiet amb-pill--block" id="codeDoor" type="button"', "code.door")
    + wt("p", 'class="amb-basis" id="codeHelp"', "code.help")
    + "</div></main></div>";
}

/* S3 3.3: THE LINK PAGE. A link opens here and spends nothing until Continue: it says which account it opens
   and what is inside, and an app's own browser is sent to Safari or Chrome first. */
/* THE NOTICE AT THE DOOR, Ambient's warning Notice with the maintenance page's own heading and its
   "Back at 14:30" under it. Drawn on the door and on the link page, shown from the first byte when the Worker hands the page the sentence (his
   switch is on), and shown by the page when a sign-in is refused for it (maintNote in the script). Empty and hidden otherwise. */
const maintNotice = (id, back) => '<div id="' + id + '" class="amb-notice amb-notice--warn mnote" role="status"' + (back ? "" : " hidden") + ">" + AMB.glyph("info")
  + "<span>" + wt("span", 'class="amb-notice__title"', "maint.h") + '<span class="mnT">' + esc(back || "") + "</span></span></div>";
function linkScreen(maint) {
  /* the link page is one shell, its hero the app's name over the line that says which {dev} it opens, then
     what is inside as the system's settings rows, an app's own browser told where to go in a notice, one quiet Copy and one solid Continue */
  const row = (g, k) => '<li><div class="amb-setting"><span class="amb-setting__name">' + AMB.glyph(g) + wt("span", "", k) + "</span></div></li>";
  return '<div id="link" class="amb-shell" hidden><main class="amb-screen"' + AT_VERSION + '>'
    + '<header class="amb-hero amb-hero--compact amb-mesh">' + wt("h1", 'class="amb-hero__title"', "link.h")
    + wt("p", 'class="amb-hero__sub" id="linkLead"', "link.lead") + "</header>"
    + '<div class="amb-stack gcol">' + maintNotice("linkMaint", maint)
    + '<div class="amb-settings">' + wt("h2", 'class="amb-settings__head"', "link.inside") + '<ul class="amb-settings__list">'
    + row("home", "link.r1") + row("tag", "link.r2") + row("doc", "link.r3") + "</ul></div>"
    /* an app's own browser keeps nothing once it closes: the phone's own menu mark, and where to go */
    + '<div class="amb-notice amb-notice--warn" id="linkInapp" hidden>' + AMB.glyph("info") + "<span>"
    + wt("span", 'id="inappIos"', "link.inappIos", 20)
    + wt("span", 'id="inappDroid" hidden', "link.inappDroid", 20) + "</span></div>"
    + wt("button", 'class="amb-pill amb-pill--quiet amb-pill--block" id="linkCopy" type="button" hidden', "link.copy")
    + wt("button", 'class="amb-pill amb-pill--block" id="linkGo" type="button"', "link.go")
    + '<p class="msg" id="linkMsg" role="status" aria-live="polite"></p>'
    + wt("p", 'class="amb-field__hint gonce" id="linkOnce"', "link.once")
    + "</div></main></div>";
}

/* S8 8.2: EVERY SHUT LINK ANSWERS THIS, WORD FOR WORD. Unknown, malformed, withdrawn, declined and
   waiting ids all get it, in the board's own look, so the door tells a stranger nothing about which
   it was and never leaves them on a bare "Not found". Its tab says so too, one title for every kind. */
export function shutPage(nonce) { return onePage("shut", nonce); }
/* A PAGE THAT SAYS ONE THING is the shut link and the site's own 404. Neither says anything but its key's words
   (nf.* for the 404), so a path or a query never reaches it. One shell of the system in Slate, as the maintenance
   page is, its hero the heading and the line (a page that is not the app's names nothing). */
function onePage(k, nonce) {
  return guestPage("slate", '<h1 class="amb-hero__title">' + wd(k + ".h") + '</h1><p class="amb-hero__sub">' + wd(k + ".p") + "</p>", "", nonce, esc(EN[k + ".title"]));
}
export function notFoundPage(nonce) { return onePage("nf", nonce); }
/* S13 13.1, HIS DECISION D12: EVERY PAGE OF THE COUNTER IS KEPT OUT OF THE TRANSLATOR. On a phone set
   to another language, Chrome offers to translate a page, and accepting sends what is on it, an opened statement
   included, to a translation service. translate="no" on the root and Google's notranslate say no for every page:
   the customer's, a guest board, a shut link and Salt Admin. */
/* THE MOVE TO AMBIENT: THE KIT'S HELPERS, one source for both faces. Each returns Ambient markup as a string, its words escaped
   (a value given as {html} is put in as it is), so every place builder draws a part the same way. The page's server uses AMB; his page's
   script is handed the same function (spliced as its source beside OWNER_JS, as `amb`), with esch and the books in PSYM's order, and adds
   amb.node(html) to make an element of one. Written without arrows or template literals, since it travels as source. The guide:
   kit.md in the notes of the move. */
export function ambKit(esc, books, fam) {
  var kH = function (x) { return x && typeof x === "object" && x.html != null ? String(x.html) : esc(x == null ? "" : x); };
  var kAt = function (a) { var o = ""; if (typeof a === "string") return a ? " " + a : ""; for (var k in a || {}) { if (a[k] === false || a[k] == null) continue; o += " " + k + (a[k] === true ? "" : '="' + esc(a[k]) + '"'); } return o; };
  var kGlyph = function (name, size) { return '<svg class="amb-icon' + (size ? " amb-icon--" + size : "") + '" aria-hidden="true"><use href="#amb-' + name + '"/></svg>'; };
  var kChip = function (word, tone) { return '<span class="amb-chip' + (tone ? " amb-chip--" + tone : "") + '">' + kH(word) + "</span>"; };
  var kStat = function (label, value) { return '<div class="amb-stat"><span class="amb-stat__label">' + kH(label) + '</span><span class="amb-stat__value">' + kH(value) + "</span></div>"; };
  return {
    glyph: kGlyph, chip: kChip, stat: kStat,
    kindChip: function (book, word) { if (fam && Object.prototype.hasOwnProperty.call(fam, book)) book = fam[book]; var n = books.filter(function (b) { return b !== "_"; }).indexOf(book) + 1;   /* a variant takes its family's hue */ return '<span class="amb-chip' + (n > 0 && n <= 6 ? " amb-kind-" + n : "") + '"><span class="amb-chip__dot"></span>' + kH(word) + "</span>"; },
    pill: function (word, attrs, o) { o = o || {}; return '<button type="button" class="amb-pill' + (o.sm ? " amb-pill--sm" : "") + (o.quiet ? " amb-pill--quiet" : "") + (o.block ? " amb-pill--block" : "") + '"' + kAt(attrs) + ">" + kH(word) + "</button>"; },
    circle: function (label, name, attrs) { return '<button type="button" class="amb-circle" aria-label="' + esc(label) + '"' + kAt(attrs) + ">" + kGlyph(name) + "</button>"; },
    setting: function (name, value, attrs) {
      if (value && value.control) return '<label class="amb-setting"' + kAt(attrs) + '><span class="amb-setting__name">' + kH(name) + "</span>" + value.control + "</label>";
      if (attrs) return '<button type="button" class="amb-setting"' + kAt(attrs) + '><span class="amb-setting__name">' + kH(name) + '</span><span class="amb-setting__value">' + kH(value) + "</span>" + kGlyph("next", "sm") + "</button>";
      return '<div class="amb-setting"><span class="amb-setting__name">' + kH(name) + '</span><span class="amb-setting__value">' + kH(value) + "</span></div>";
    },
    settings: function (head, rows, foot) { return '<div class="amb-settings">' + (head ? '<h3 class="amb-settings__head">' + kH(head) + "</h3>" : "") + '<ul class="amb-settings__list">' + (rows || []).map(function (r) { return "<li>" + r + "</li>"; }).join("") + "</ul>" + (foot ? '<p class="amb-settings__foot">' + kH(foot) + "</p>" : "") + "</div>"; },
    task: function (t) {
      return '<article class="amb-task' + (t.tone ? " amb-task--" + t.tone : "") + '"><div class="amb-task__head"><span class="amb-task__kind">' + kH(t.kind) + "</span>" + (t.state ? kChip(t.state, t.tone) : "") + "</div>"
        + '<h3 class="amb-task__title">' + kH(t.title) + "</h3>"
        + (t.figures && t.figures.length ? '<div class="amb-task__figures">' + t.figures.map(function (f) { return kStat(f[0], f[1]); }).join("") + "</div>" : "")
        + (t.text ? '<p class="amb-task__text">' + kH(t.text) + "</p>" : "")
        + (t.flags && t.flags.length ? '<ul class="amb-task__flags">' + t.flags.map(function (f) { return "<li>" + kChip(f[0], f[1]) + "</li>"; }).join("") + "</ul>" : "")
        + (t.acts && t.acts.length ? '<div class="amb-task__acts">' + t.acts.join("") + "</div>" : "") + "</article>";
    },
    row: function (r) {
      return '<button type="button" class="amb-row"' + kAt(r.attrs) + ">" + (r.thumb != null ? '<span class="amb-thumb" aria-hidden="true">' + kH(r.thumb) + "</span>" : "")
        + '<span class="amb-row__text"><span class="amb-row__title">' + kH(r.title) + "</span>" + (r.sub != null ? '<span class="amb-row__sub">' + kH(r.sub) + "</span>" : "") + "</span>"
        + (r.age != null || r.act != null ? '<span class="amb-row__trail amb-row__trail--stack">' + (r.age != null ? '<span class="amb-row__age">' + kH(r.age) + "</span>" : "") + (r.act != null ? '<span class="amb-row__act">' + kH(r.act) + "</span>" : "") + "</span>" : "") + "</button>";
    },
    notice: function (text, warn, title) { return '<div class="amb-notice' + (warn ? " amb-notice--warn" : "") + '">' + kGlyph("info") + "<span>" + (title ? '<span class="amb-notice__title">' + kH(title) + "</span>" : "") + kH(text) + "</span></div>"; },
    section: function (word) { return '<h2 class="amb-section">' + kH(word) + "</h2>"; },
    node: function (html) { var t = document.createElement("template"); t.innerHTML = html; return t.content.firstElementChild; }
  };
}
export const AMB = ambKit(esc, Object.keys(PSYM), PFAM);
/* every place of Salt Admin opens the same way on
   every screen. Its title alone (aHero: no room kept over it, the + gone), then its head (aHead): row 1 its parts, a sliding segment; row 2 its status, the
   same on every place, a dot and a word each: Live and the time (barDraw), the shop's state (data-barhours, a tap to Settings > Hours), Supply tight while
   it is (moodSet, on every place), and at its end Ledger (a tick, or the count of differences: ledgerPaint) and Approve with the rows that wait, 0 greyed
   (barLive), never hidden. Then the place's headline (aLead), what its hero's line said. Under 480px a phone does without when the state next changes,
   Supply tight's word (its dot stays) and Ledger's word once its tick or count says it; each control keeps its name. The test surface draws no Ledger and
   no Approve. live marks Needs you's, the ones barDraw reads (applied). */
function aHero(title) {
  /* the title also leads (amb-hero--lead, Ambient): on a phone it stands large
     at the start, as the best-known apps open a screen; from 960px the working shell's compact hero draws it in the bar's row */
  /* on a phone the status is one small line over the title
   (the hero's kicker, Ambient): Live and the time, Supply tight while it is, and the shop's state, a tap to Settings > Hours (the kicker's one control). The status row under the
   title is not drawn under 960px (design/site.css); from 960px Ambient draws no kicker and the row stands in the bar. Ledger and Approve are rows of At a glance. */
  return '<header class="amb-hero amb-hero--compact amb-hero--title amb-hero--lead amb-mesh"><p class="amb-hero__kicker akick"><span data-kicklive></span>, <span data-clock></span>'
    + '<span data-kickheat hidden><span aria-hidden="true"> · </span>Supply tight</span><span data-kickdot aria-hidden="true" hidden> · </span><button type="button" class="amb-hero__act" data-kickhours data-act="kick.hours" hidden></button></p>'
    + '<h1 class="amb-hero__title">' + esc(title) + "</h1></header>";
}
/* Ledger check and Approve, one drawing each, at the bar's end in every place; under 960px, where the bar is not drawn, Orders' own two stand in its lede (stmt/owner.js ordActsPut) */
const aLedger = () => '<button type="button" class="amb-pill amb-pill--quiet aled" data-ledger data-act="bar.ledger" aria-pressed="false" aria-label="Ledger check">' + '<span class="aled__ok" data-ledger-ok hidden>' + AMB.glyph("check", "sm") + "</span>"
  + '<span class="aled__word">Ledger</span><span class="amb-chip amb-chip--neg" data-ledger-n hidden></span></button>';
const aApprove = (id) => '<button type="button" class="amb-pill amb-pill--quiet"' + (id ? ' id="aApprove"' : "") + ' data-approve data-act="bar.approve">Approve<span class="amb-segment__count" data-approve-n data-zero>0</span></button>';
function aHead(parts, o) {
  o = o || {};
  return '<div class="amb-head">' + (parts || "")
    + '<div class="amb-status" role="group" aria-label="Status">'
    + '<span class="amb-status__live abarlive" data-barlive' + (o.live ? ' id="aBarLive"' : "") + '></span><span class="amb-status__time clk" data-clock></span>'
    + '<button type="button" class="amb-status__state ashop"' + (o.live ? ' id="aBarHours"' : "") + ' data-barhours data-act="bar.hours" hidden></button>'
    + '<span class="amb-status__flag" data-heat title="Supply tight" hidden><span class="amb-chip__dot"></span><span class="amb-status__word">Supply tight</span></span>'
    + (o.acts ? '<div class="amb-status__end">'
      + aLedger() + aApprove(o.live) + "</div>" : "")
    + "</div></div>";
}
/* a headline that speaks for some parts of its place only names them, as a section does (data-in), so Customers'
   count of accounts stands over Accounts alone; the practice surface draws no Accounts part, so it never shows "Reading." there */
/* Needs you leads with ONE figure, what waits on his tap, large, and the rest of its sentence as the line under it.
   The words are the headline's own, in the same order, so the place reads as it did (stmt/owner.js drawLead) */
const aLede = (id) => '<div class="amb-lede" id="' + id + '"><p class="amb-lede__figure">Reading</p><p class="amb-lede__line"> what needs you.</p></div>';
/* A PLACE'S LEDE: one figure, large, the rest of its sentence under it, and its one or two actions at the end of the line. The words are a box of their own
   (id), which the owner's script writes (ledeSay); parts names the parts it speaks for */
const aSay = (id, parts, acts) => '<div class="amb-lede amb-lede--beside alede"' + (parts ? ' data-in="' + parts + '"' : "") + '><div class="amb-lede__say" id="' + id + '"><p class="amb-lede__line">Reading.</p></div>'
  + (acts ? '<div class="amb-lede__acts">' + acts + "</div>" : "") + "</div>";
/* a lede's action: a quiet small pill, the plus before its word */
const sayAdd = (word, label, act) => '<button type="button" class="amb-pill amb-pill--quiet amb-pill--sm" data-act="' + act + '" aria-label="' + label + '">' + AMB.glyph("plus", "sm") + word + "</button>";
/* New sale, the one thing he does most, the filled pill at the head of Needs you, Orders and Customers (stmt/owner.js saleSheet) */
const saleAdd = () => '<button type="button" class="amb-pill amb-pill--sm" data-act="sale.new">' + AMB.glyph("plus", "sm") + "New sale</button>";
const aLead = (id, parts) => '<p class="amb-lead" id="' + id + '"' + (parts ? ' data-in="' + parts + '"' : "") + ">Reading.</p>";
/* the device engine as the page's script carries it, built once */
const deviceJs = (words) => "var DEVICE=(function(){var NOTIFY=" + (words ? JSON.stringify(DEVICE_ENGINE.NOTIFY) : "{}") + ",INSTALL=" + (words ? JSON.stringify(DEVICE_ENGINE.INSTALL) : "{}")
  + ",LOCATE=" + (words ? JSON.stringify(DEVICE_ENGINE.LOCATE) : "{}") + ",BROWSER=" + (words ? JSON.stringify(DEVICE_ENGINE.BROWSER) : "{}") + ";\n"
  + ["deviceOf", "notifyWay", "notifyNone", "notifyFail", "installWay", "locateWay", "locateOff", "locatePrecise"].concat(words ? ["say"] : []).map((k) => "var " + k + "=" + String(DEVICE_ENGINE[k]) + ";\n").join("")
  + "return {deviceOf:deviceOf,notifyWay:notifyWay,notifyNone:notifyNone,notifyFail:notifyFail,installWay:installWay,locateWay:locateWay,locateOff:locateOff,locatePrecise:locatePrecise," + (words ? "say:say," : "") + "NOTIFY:NOTIFY,INSTALL:INSTALL,LOCATE:LOCATE,BROWSER:BROWSER};})();";
/* the reading of a link (stmt/links.js), as a page's script carries it; __name is what the bundler puts round a named function */
export const LINKS_JS = "var LINKS=(function(){var __name=function(f){return f;};return (" + String(LINK_ENGINE.client) + ")();})();";
/* his page carries the engine's words and say(); a customer's the reading functions alone (S13 13.3: every word the Counter draws is a key's
   in stmt/words.js, a browser's name too, br.<code>) */
export const DEVICE_JS = deviceJs(true), DEVICE_JS_BARE = deviceJs(false);
/* THE MOVE TO AMBIENT (light and dark follow each device). ONE HEAD FOR EVERY PAGE THE SITE SERVES:
   no theme on the root as it is served, so Ambient follows the device until a person's own is put on (lookScript); the page says it is drawn for both schemes, and the browser bar takes Lagoon's
   base in each (AMB_THEME, read out of the carried tokens by tools/stmt-style.mjs, never typed). The Night and Tide head script, its store
   (salt-look), the iPhone saved app's height script and the Aurora are gone: Ambient's shell is the screen's height by itself (--amb-h).
   DOC_OPEN is the head's first half; SITE_STYLE the stylesheet every page carries under its nonce (Ambient's tokens and parts, the site's
   layer, then the page's own older layer, which shrinks as each place is redrawn); BODY_OPEN the body with the icon sprite first. A page
   that runs script carries AMB_JS under its nonce before its own script; a guest page runs none. */
export const DOC_OPEN = '<!DOCTYPE html>\n<html lang="en" translate="no"><head><meta charset="utf-8">'
  + '<meta name="google" content="notranslate">'
  + '<meta name="color-scheme" content="light dark">'
  + '<meta name="theme-color" media="(prefers-color-scheme: light)" content="' + AMB_THEME.light + '">'
  + '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="' + AMB_THEME.dark + '">';
/* THE NOTES STAY UPSTREAM (as the salt-ds recipes' did): Ambient's notes name its other apps (Salt QR, Salt Admin) and the site's
   layer names both faces, and a customer is served this; the rules are carried to the character, the comments are not */
const noNotes = (c) => c.replace(/\/\*[\s\S]*?\*\//g, "");
export const AMB_STYLE = noNotes(AMB_TOKENS + AMB_CSS);
export const SITE_STYLE = AMB_STYLE + noNotes(SITE_CSS);
export const BODY_OPEN = '<body class="amb">' + AMB_ICONS;
/* THE THEME A PERSON CHOSE IS PUT ON <html> BEFORE ANYTHING IS DRAWN (his word of 27 Dec 2026): Ambient's mood by name, and light, dark or the device's own, read off
   this device's copy under key by the one engine the Desk runs too (stmt/look.js), carried as its own source and left as SaltLook for the page's script. It stands in
   the head, after the stylesheet, so the browser's bar takes the ground it reads. The pages at rest (the shut page, the 404, a guest's) carry none of it. */
/* still: the test surface, which wears the theme kept on this device, has no control of it and neither reads nor asks; a real page is given nothing of it */
const lookScript = (nonce, key, still) => '<script nonce="' + nonce + '">(function(){var __name=function(f){return f;};window.SaltLook=(' + String(LOOK_ENGINE.client)
  + ')();SaltLook.start(document,function(){return window.localStorage;},' + JSON.stringify(key) + ");" + (still ? "SaltLook.still=true;" : "")
  /* the count of what is opened and tapped (stmt/tally.js), left as SaltTally the same way; the test surface counts nothing */
  + (still ? "" : "window.SaltTally=(" + String(TALLY_ENGINE.client) + ")();") + "})();</script>";
export const ambScript = (nonce) => '<script nonce="' + nonce + '">' + AMB_JS + "</script>";
function guestPage(mood, hero, inner, nonce, title) {
  /* every page a guest or a stranger sees is one shell of the system, its hero first; none carries the
     older page layer or the coins' (the page's own rules stand with the pages that draw them) and none runs the system's script */
  return DOC_OPEN
    + '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
    + '<meta name="robots" content="noindex,nofollow,noarchive">'
    + '<meta name="referrer" content="no-referrer">'
    + "<title>" + title + "</title>"
    + '<style nonce="' + nonce + '">' + SITE_STYLE + "</style></head>" + BODY_OPEN
    + '<div class="amb-shell" data-mood="' + mood + '"><main class="amb-screen"' + AT_VERSION + '><header class="amb-hero amb-hero--compact amb-mesh">' + hero + "</header>" + inner + "</main></div></body></html>";
}

/** The landing page. `user` is the normalised username to prefill, or "". `nonce` ties the
    inline style and script to the CSP.

    `owner`, when given, is {master, accounts:[{code,username}]} and turns the same page into the
    owner's own: the roster stands where the gate does, and a tap fills the username and the master
    into the form the customer uses and submits it. It is this rather than a second page so that
    everything past the door -- the issue strip, the statement, the prices, the lock -- is the
    customer's own code, opened the customer's own way. Only the door changes. The route that serves
    this is behind Cloudflare Access and verifies the token itself; see stmt/access.js. */
/* COUNTER BATCH A (reversing S7 7.5's still card of his D14): THE TODAY CARD at the head of Home. The time in
   Kuala Lumpur, whether the Counter is open and until when or when it opens (off /hours, once signed in), and his notice, one line at a time,
   the next every six seconds, with Pause. Under reduced motion every line stands and nothing turns. Nothing in it is a live region: a line
   that changes is never read out unasked. Drawn at first paint with the notice's lines; the open or closed line waits for /hours. */
function noticeCard(b) {
  const lines = (b && Array.isArray(b.lines)) ? b.lines : [];
  /* the card is one notice (whether the Counter is open moved to the head's status row; the card keeps what it means). Whether the Counter is open is its title and the line under it follows, then his
     notice, a line at a time, with Pause. The clock is the hero's own time line now, so the card does not say the time twice. */
  return '<div id="today" class="amb-notice"' + (lines.length ? "" : " hidden") + wl("today.aria") + ">" + AMB.glyph("info")
    /* OPEN OR CLOSED IS SAID ONCE, over the title. The sentence here says what it means for an order and stands without a head: each names its own
       moment (today, when we open), so nothing in it points to a word that is elsewhere */
    + '<span><span id="todayNote" class="hnote hblock" hidden><span id="todayLine" class="hblock"></span></span>'
    + '<span id="bull" class="hnote hblock"' + (lines.length ? "" : " hidden") + ">" + wt("span", 'class="amb-notice__title"', "bull.h")
    + '<span class="hlines">' + lines.map((l, i) => '<span class="hline"' + (i ? " hidden" : "") + ">" + esc(l) + "</span>").join("") + "</span>"
    /* whether the Counter is open is the head's status row now; the card keeps what that means for an order */
    + wt("button", 'type="button" class="amb-pill amb-pill--quiet amb-pill--sm hpause" aria-pressed="false" hidden' + wl("bull.pause"), "bull.pause") + "</span></span></div>";
}
/* S9 9.2: SALT ADMIN'S PLACES AND ITS FILTERS. The icons are drawn here, stroked like the product marks,
   and loaded from nowhere; the key is the ring with a keyhole its home-screen icon carries (9.7). */
/* HIS DECISION: FIVE PLACES, Needs you, Orders, Customers, Record and Shop. "Maker" is retired on screen. A place but Needs you has
   its parts, each [the id its address and its sections carry, its word], drawn as the system's tab strip; the first opens with the place. */
/* VENDORS IS IN THE RAIL, its icon Ambient's tag, its two parts Vendors and Compare. There is no Record place; each
   of its forms is a sheet (stmt/owner.js formSheetBuild) opened from its home, and the old addresses land on the new homes (#record and #record/entry on Vendors, #record/customers on Customers, #record/pricing on Settings, Pricing).
   ADMIN_WORD names every place of the page for a strip's own name. */
const ADMIN_PLACES = [["needs", "Needs you"], ["orders", "Orders"], ["customers", "Customers"], ["vendors", "Vendors"], ["shop", "Settings"]];   /* his fifth place is Settings (Shop is the Counter's buying page); its id, hash and acts stay shop */
/* THE TEST SURFACE: Salt Admin on the practice accounts draws four places, Needs you, Orders, Payments and
   Chat; the last two open a part (the third field), and Record, Shop, the account list, the links, Approve, Group and Ledger are not drawn */
const TEST_PLACES = [["needs", "Needs you"], ["orders", "Orders"], ["orders", "Payments", "payments"], ["customers", "Chat", "messages"]];
const TEST_PARTS = { orders: ["todo", "open", "done", "ended", "payments"], customers: ["messages"] };
/* a place's rail button: data-p names the part a test place opens */
const placeBtn = (cls, inner) => ([m, w, p]) => '<button type="button" class="' + cls + ' place" data-m="' + m + '"' + (p ? ' data-p="' + p + '"' : "")
  + ' data-act="nav.' + (p || m) + '" aria-label="' + w + '" data-word="' + w + '">' + inner(m, w, p) + "</button>";
const ADMIN_WORD = { needs: "Needs you", orders: "Orders", customers: "Customers", vendors: "Vendors", shop: "Settings" };
const ADMIN_PARTS = {
  needs: [["todo", "To do"], ["pending", "Pending"], ["fyi", "FYI"]],
  orders: [["todo", "To do"], ["open", "Open"], ["done", "Done"], ["ended", "Ended"], ["approve", "Approve"], ["payments", "Payments they sent"], ["ledger", "Ledger check"]],
  customers: [["accounts", "Accounts"], ["messages", "Messages"], ["associates", "Associates"]],
  vendors: [["vendors", "Vendors"], ["compare", "Compare"]],
  shop: [["all", "Settings"], ["hours", "Shop hours"], ["points", "Collection points"], ["seen", "What customers see"], ["help", "Their help"], ["market", "Market"], ["calendar", "Calendar"], ["notice", "Notice"], ["group", "Group orders"], ["pricing", "Pricing"], ["practice", "Practice"], ["device", "This device"]]   /* Pricing, Printed sizes and Desk reminders, came from Record */
};
/* THE PARTS ARE ONE SEGMENT OF FOUR, To do, Open, Done and Ended, To do carrying the count of what waits
   on the owner; To do and Open each list the next step's heads (STEPS in stmt/owner.js: Paid, hand over; Out, collect payment; and the rest). Approve has no control of its own: the bar's Approve reaches it, and #orders/approve still opens it.
   Ledger check is the bar's, in every place (aHero), its part and its address #orders/ledger kept; Group orders is a
   part of Settings (#shop/group, the old #orders/group landing there); Payments they sent has no row here, its part and #orders/payments kept, since Needs you's payment
   cards, the owner's alerts and the test surface's Payments place open it. */
const ADMIN_ORDER_STAGES = ["todo", "open", "done", "ended"];
/* the four stages are Ambient's Segment, each with its count, one with none dimmed (aria-disabled, the count 0: stmt/owner.js paintOrdCounts);
   only To do and Open say their count, Done and Ended none */
/* a place's parts are underlined tabs across the content from 960px (amb-segment--tabs), so they never read as the filter pills under them; a phone keeps the segment */
/* the segment is the head's first row, sliding where more than fit, never wrapping */
const ordSegment = () => '<div class="amb-segment amb-segment--tabs amb-segment--slide aparts" role="group" aria-label="Orders" data-place="orders">'
  + ADMIN_ORDER_STAGES.map((k) => '<button type="button" class="amb-segment__opt" data-part="' + k + '" data-act="part.orders.' + k + '" aria-pressed="' + (k === "todo" ? "true" : "false") + '">'
    + ADMIN_PARTS.orders.filter((x) => x[0] === k)[0][1] + '<span class="amb-segment__count" hidden></span></button>').join("") + "</div>";
const adminParts = (p, test) => test && !TEST_PARTS[p] && p !== "needs" ? ""
  : p === "orders"
  ? ordSegment()
  /* Shop's four parts are a text tab row on the nav recipe, as Needs you's kinds; the acts, ids and aria-selected as every strip's */
  /* Record's three parts and Shop's six are Ambient's Segment (three or four, one row; six, wrapping), a part pressed not selected, the count of what
     waits unsent beside Record's; the acts, ids and addresses as every strip's */
  /* Settings has no strip: its parts are the rows of its list (aSettings), and the way back stands at the head of each */
  : p === "shop" ? aShopHead()
  : p === "customers" || p === "needs" || p === "vendors"
  ? '<div class="amb-segment amb-segment--tabs amb-segment--slide aparts" role="group" aria-label="' + ADMIN_WORD[p] + '" data-place="' + p + '">'
    + ADMIN_PARTS[p].filter(([k]) => !test || !TEST_PARTS[p] || TEST_PARTS[p].includes(k)).map(([k, w]) => '<button type="button" class="amb-segment__opt" data-part="' + k + '" data-act="part.' + p + "." + k
    + '" aria-pressed="' + (k === ADMIN_PARTS[p][0][0] ? "true" : "false") + '">' + w + (p === "needs" ? '<span class="amb-segment__count" hidden></span>' : "") + "</button>").join("") + "</div>"
  : "";
/* SETTINGS IS A LIST: a row a part with what it is set to now (stmt/owner.js shopPaint), each opening its page, in three groups. The strip of eight slid, and
   five of the eight were off a phone's edge. The rows are the part's buttons (data-part), so an address, an act and a tap are what they were; Theme alone is
   no part, its row opening the theme's sheet over the list (stmt/owner.js).
   RARELY USED IS FOLDED, NEVER GONE (his yes of 27 Dec 2026): the parts nobody had opened stand under one shut head that names them, each row, act and address as it was. */
const SHOP_GROUPS = [["The counter", ["hours", "points", "seen", "notice", "market", "help"]], ["This app", ["theme", "device"]]];
const SHOP_RARE = ["calendar", "group", "pricing", "practice"];
/* what a part with nothing to read says it holds */
const SHOP_SAY = { market: "Demand, stock", calendar: "Holidays, marks", group: "Bulk orders", pricing: "Sizes, reminders", help: "Four answers" };
const SHOP_WORD = Object.assign({ theme: "Theme" }, Object.fromEntries(ADMIN_PARTS.shop));
const shopRow = (k) => '<li><button type="button" class="amb-setting"' + (k === "theme" ? ' data-act="shop.theme"' : ' data-part="' + k + '" data-act="part.shop.' + k + '"') + '><span class="amb-setting__name">' + SHOP_WORD[k]
  + '</span><span class="amb-setting__value" data-shopval="' + k + '">' + (SHOP_SAY[k] || "") + "</span>" + AMB.glyph("next", "sm") + "</button></li>";
const aSettings = () => '<div id="shopList" class="amb-stack aparts asetlist" data-in="shop.all" data-place="shop" role="group" aria-label="Settings">' + SHOP_GROUPS.map(([h, ks]) => '<div class="amb-settings"><h2 class="amb-settings__head asetlist__head">' + h
  + '</h2><ul class="amb-settings__list">' + ks.map(shopRow).join("") + "</ul></div>").join("")
  + '<details class="amb-disclose amb-disclose--fold" id="shopRare"><summary class="amb-disclose__head" data-act="shop.rare"><h2 class="amb-disclose__title asetlist__head">Rarely used</h2>' + AMB.glyph("chevron", "sm").replace('class="', 'class="amb-disclose__mark ')
  + '<span class="amb-disclose__line">' + SHOP_RARE.map((k) => SHOP_WORD[k]).join(", ") + '</span></summary><div class="amb-disclose__body amb-settings"><ul class="amb-settings__list">' + SHOP_RARE.map(shopRow).join("") + "</ul></div></details></div>";
/* a part's own head: the way back to the list, and the part's name */
const aShopHead = () => '<header id="shopHead" class="amb-thread__head arec" data-place="shop" data-in="' + ADMIN_PARTS.shop.slice(1).map(([k]) => "shop." + k).join(" ") + '" hidden>'
  + '<button type="button" class="amb-circle" data-part="all" data-act="shop.back" aria-label="All settings">' + AMB.glyph("back") + '</button><div class="amb-thread__who"><h2 class="amb-thread__title" id="shopHeadT"></h2></div></header>';
/* PHASE 1b: Needs you's kind chips. They filter the one list and read nothing; each is a control with an act of its own, need.kind.<kind> */
/* and Purchases, the lots that wait on him, beside Orders */
const ADMIN_KINDS = [["all", "All"], ["orders", "Orders"], ["purchases", "Purchases"], ["payments", "Payments"], ["messages", "Messages"], ["rows", "Rows"], ["accounts", "Accounts"]];
/* a list's filter, Ambient's pull-down menu; each choice keeps its act and its key, its count painted by the owner's script */
const aFilter = (id, label, opts, key, act, cls, endward) => '<div class="amb-filter' + (endward ? " amb-filter--end" : "") + '"><button type="button" class="amb-pill amb-pill--quiet amb-pill--sm amb-filter__btn" aria-expanded="false" aria-controls="' + id + '" data-act="' + act + '.menu">'
  + label + ' <span class="amb-filter__value">' + opts[0][1] + "</span>" + AMB.glyph("chevron") + "</button>"
  + '<div class="amb-filter__menu" id="' + id + '" role="group" aria-label="' + label + '" hidden>' + opts.map(([k, w], i) => '<button type="button" class="amb-filter__opt' + (cls ? " " + cls : "") + '" ' + key + '="' + k + '" data-act="' + act + (act === "need.kind" ? "." : "-") + k
    + '" aria-pressed="' + (i ? "false" : "true") + '">' + AMB.glyph("check") + '<span class="amb-filter__word">' + w + '</span><span class="amb-segment__count' + (cls ? " " + cls + "__n" : "") + '"></span></button>').join("") + "</div></div>";
const ADMIN_FILTERS = [["all", "All"], ["unsent", "Not sent"], ["unopened", "Not opened"], ["owes", "They owe"], ["locked", "Locked out"], ["none", "No account"]];
/* Vendors' filters, counted as Customers' are (stmt/owner.js SIDES.vendor), and the row at the head of each list that adds one, Ambient's action row with the plus (the twin of the other: New vendor, New customer) */
const VENDOR_FILTERS = [["all", "All"], ["topay", "To pay"], ["onorder", "On order"], ["late", "Late"], ["quiet", "Quiet"]];
/* Orders holds both sides, so its filters under the stage tabs are All, Sales and Purchases, counted by the owner's script (stmt/owner.js ordSidePaint) */
const ORDER_SIDES = [["all", "All"], ["sales", "Sales"], ["purchases", "Purchases"]];
const newRow = (word, act) => '<div class="amb-settings"><ul class="amb-settings__list"><li><button type="button" class="amb-action" data-act="' + act + '"><span class="amb-action__icon">' + AMB.glyph("plus", "sm") + "</span>" + word + "</button></li></ul></div>";
/* each place is an Ambient glyph and its word on the tab bar */
const ADMIN_GLYPH = { needs: "inbox", orders: "doc", customers: "people", vendors: "tag", shop: "store" };
/* S7 7.1: THE CUSTOMER'S PLACES, in the order the bar draws them. Each is [the id its panel and
   its buttons carry, its word, its address]: Home opens first, and Rewards is an associate's alone. The ids are the
   tabs' own (stmt, order, card), so every road that named a tab still names its place. */
export const PLACES = [["home", EN["place.home"], "home"], ["prices", EN["place.prices"], "prices"], ["order", EN["place.order"], "orders"],
  ["stmt", EN["place.stmt"], "account"], ["card", EN["place.card"], "rewards"]];
/* Home, Shop, Orders, Account and Rewards, each its Ambient glyph (0.7.2) */
const PLACE_GLYPH = { home: "home", prices: "tag", order: "doc", stmt: "person", card: "star" };
/* a place as a button on the tab bar, data-t; Rewards starts hidden. It keeps the rail's old id (tPrices, tOrder, tCard), so what found a
   tab by its id finds its place */
const placeAttrs = (t, id) => (id ? ' id="t' + t.charAt(0).toUpperCase() + t.slice(1) + '"' : "") + ' data-t="' + t + '"' + (t === "home" ? ' aria-current="page"' : "") + (t === "card" ? " hidden" : "");
/* ONE DOCK. The rail (Batch A's, with the app's name over it and whose account it is) and the App bar at a
   phone's foot were two sets of the same buttons; Ambient's dock is one tab bar, which the shell stands up as the rail from 960px. A tab's
   count is Ambient's (0.7.2, amb-tab__count, data-n: the orders that need them): drawn from 1, hidden from the reader, the tab's own name
   saying it (placeCounts writes "Orders, 3 waiting"). */
function placesDock() {
  return '<div class="amb-dock"><nav class="amb-tabbar"' + wl("place.bar") + ">" + PLACES.map(([t]) => '<button type="button" class="amb-tab"' + placeAttrs(t, true)
    + wl("place." + t) + ' data-word="' + esc(EN["place." + t]) + '">'
    + AMB.glyph(PLACE_GLYPH[t]) + wt("span", "", "place." + t) + '<span class="amb-tab__count" data-n="' + t + '" aria-hidden="true" hidden></span></button>').join("") + '</nav></div>';
}
/* THE TEST SURFACE. `test` is null on every real page, which is then the page it always was; under /all/test
   it is {base, u}: the page's every request goes under the base, its storage under salt-test:, and it registers no service worker, manifest,
   push or passkey (TEST_SHIM, spliced into the script's own scope, so every fetch, localStorage, sessionStorage and navigator in it is the
   shim's). The customer view signs in on its own as `u` with the published test password. */
export function landingPage(user, nonce, owner, bulletin, test, maint) {
  const u = esc(user || "");
  return DOC_OPEN
    + '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
    + '<meta name="robots" content="noindex,nofollow,noarchive">'
    + '<meta name="referrer" content="no-referrer">'
    /* saved as an app. The name and the icon say what the page is and never whose it is. */
    /* HIS INSTRUCTION: he wants the admin page reachable from the phone's home screen.
       A standalone app has NO ADDRESS BAR, so from inside Salt Counter there is no way to reach /all
       at all. `start_url` resolves against the MANIFEST'S own url, so the customer manifest served at
       the root opens at the root however he saved it: saving from /all would have given him the
       customer door under another name. His own page therefore links its own manifest, which lives
       behind Access with the rest of the prefix and opens where he saved it from. */
    /* A MANIFEST IS FETCHED WITHOUT COOKIES unless the link asks for them, so behind
       Access his own came back refused and the phone saved a page with no name. use-credentials on
       his route alone; the customer's manifest is public and its link is left as it was. */
    + (test ? "" : owner ? '<link rel="manifest" href="/all/manifest.webmanifest" crossorigin="use-credentials">'
      : '<link rel="manifest" href="/manifest.webmanifest">')
    + '<link rel="icon" type="image/png" sizes="128x128" href="' + (owner ? "/icon-key-tab.png" : "/icon-tab.png") + '">'   /* the browser tab had no icon link; and his word, on a clear ground, so the tab carries the ring and not the home screen's black tile */
    + '<link rel="apple-touch-icon" href="' + (owner ? "/icon-key.png" : "/icon.png") + '">'
    + '<meta name="apple-mobile-web-app-capable" content="yes">'
    + '<meta name="mobile-web-app-capable" content="yes">'
    /* black-translucent draws the iPhone's clock WHITE over the page,
       whatever the page is, so a saved Salt Counter or Salt Admin in light mode showed a white clock on Lagoon's pale ground. default
       gives the bar the page's theme-color for the device's mode, with the clock in the colour that reads on it */
    + '<meta name="apple-mobile-web-app-status-bar-style" content="default">'
    /* his page is Salt Admin, as its manifest says; the customer's is Salt Counter */
    + '<meta name="apple-mobile-web-app-title" content="' + (owner ? "Salt Admin" : "Salt Counter") + '">'
    + "<title>" + (owner ? "Salt Admin" : "Salt Counter") + "</title>"
    + '<style nonce="' + nonce + '">' + SITE_STYLE + PAGE_CSS + "</style>"
    /* the test surface wears his own theme and keeps none */
    + lookScript(nonce, owner || test ? "salt-admin-theme" : "salt-theme", !!test) + "</head>" + BODY_OPEN
    + (owner
      /* THE OWNER'S PAGE IS ONE AMBIENT SHELL, with no app bar (the place
       head: Record is one tap in the dock); the screen holds each place, each opening with its title alone, then its
       head (the parts, then the status) and its headline (aHero, aHead, aLead above); one dock of the five places,
       which Ambient stands up as the rail from 960px. The mood is the theme chosen, on <html> (lookScript); the market's heat is said in the
       status, Supply tight, and colours nothing. .adm stays on the root, where every older rule of the owner's page is
       scoped until its place is redrawn. */
      ? '<div id="roster" class="amb-shell amb-shell--rail amb-shell--page amb-shell--work adm">'
        + '<main class="amb-screen amb-screen--docked"' + AT_VERSION + '>'
        /* PHASE 4c: THE UNSENT-ENTRY BANNER, over every place and shown by the owner's script only while an entry sent from this phone waits unconfirmed on it */
        + '<div id="unsentBar" class="amb-stack" hidden></div>'
        /* WHAT IS ON SCREEN IS DECIDED BY data-in, which names the places and the parts an element shows in
           ("orders" is every part of Orders, "orders.group" that part alone). The owner's script hides the rest (stmt/owner.js, go),
           so a section is moved between parts by changing its words here and nothing else. An element with none shows with its place. */
        /* S9 9.1: his home is Needs you, one card a thing with its action on it (stmt/owner.js) */
        /* each place is an amb-place, and so is a place's body and each part that holds a split
           with filters before it, so the shown chain reaches the split and its two panes take the screen and scroll apart; a split that is itself a part
           (Orders' stages, Shop's hours) is never an amb-place. The parts segment stays before the body (asked) */
        + '<div id="mHome" class="amb-place" data-in="needs">' + aHero("Needs you") + aHead(adminParts("needs", test), { live: true, acts: !test }) + (test ? aLede("nCount") : '<div class="amb-lede amb-lede--beside alede"><div class="amb-lede__say" id="nCount"><p class="amb-lede__figure">Reading</p><p class="amb-lede__line"> what needs you.</p></div><div class="amb-lede__acts">' + saleAdd() + "</div></div>")
        /* plan 1: a read that failed leads the page, with a Retry (stmt/owner.js drawFail) */
        /* the head is one stack: a read that failed (Ambient's warning Notice) and the kinds (counted filters, one chosen); the glance (Ambient's tiles, each a link
           to Orders: Ready, To approve, Receivables with its meter) heads the queue's pane. Under the head the queue and the open card, two columns from
           960px, the card's one main action the foot of its column (stmt/owner.js needPane, nFoot); Stock by book under both, a table that stacks on a phone. */
        + '<div class="amb-stack" id="nFailBox" hidden><div id="nFail" class="amb-notice amb-notice--warn nfail" role="alert" hidden></div></div>'
        /* the queue and the card are panes; Stock by book closes the queue's pane, since only hidden places may follow a split */
        /* the glance is the queue's first group, under its own section head, two tiles across and Receivables across both */
        + '<div class="amb-split amb-split--panes nsplit"><div class="amb-stack" id="nqueue">'
        /* the kinds narrow the list, so their menu stands at its head, never in the head of the place */
        + '<div class="nkinds">' + aFilter("nKinds", "Show", ADMIN_KINDS, "data-chip", "need.kind", "nkopt") + '</div><div id="nlist" class="nlist"></div>'
        /* what needs the owner comes first, so the glance stands AFTER the queue */
        + '<div class="nglancebox" id="nGlanceBox" hidden><h2 class="amb-section amb-section--quiet">At a glance</h2>'
        /* the glance is three plain rows on one card, each ending in the mark that it opens (Ambient 0.7.66), no longer three tiles */
        + '<ul id="nGlance" class="amb-list amb-list--card nglance" aria-label="At a glance" hidden></ul></div>'
        + '<section id="nStock" class="amb-stack nstock" aria-label="Stock by book" hidden></section></div>'
        + '<div class="amb-stack" id="nrecord"><div id="nopen" class="nopen" aria-label="The open card" hidden></div><div class="amb-settings rnone panenone"><h3 class="amb-settings__head">No card open</h3><ul class="amb-settings__list"><li><div class="amb-setting"><span class="amb-setting__name">Choose a card to see it in full.</span></div></li></ul></div></div></div>'
        + "</div>"
        /* ORDERS: the Counter's orders by stage, the payments customers say they sent, and the group orders. The stages filter one list
           (#makerOrderList, a row an order); a row opens that order's card in #makerReview, beside the list from 860px and in its place
           below it (PHASE 1c). Order for them, opened from an account, stands at the head of the place. */
        + '<div id="oOrders" class="aplace amb-place" data-in="orders" hidden>'
        + aHero("Orders") + aHead(adminParts("orders", test), { acts: !test }) + aSay("makerReviewStatus", null, test ? "" : saleAdd())
        + '<div class="abody amb-place">'
        /* the orders are two panes, the queue (its groups, then More) and the record, which ends in its one main action as its foot;
           from 960px they stand side by side, below it the open order takes the list's place and has its way back */
        + '<div id="oSplit" class="amb-split amb-split--panes amb-split--alone" data-in="orders.todo orders.open orders.done orders.ended" role="region" aria-label="Orders">'
        /* the queue's head is the find field, a code on either side, and Show, the filters All, Sales and Purchases, each counted.
         Measured in Chromium at 390: with the longest choice pressed the field holds 65px of words, so its placeholder is "A code"
         (49px), as Vendors' is; "A code, either side" (131px) would be cut with every choice, and so would Customers' "A code or a username" (155px in 69px) */
        + '<div class="amb-stack ordqueue"><div class="afind"><div class="amb-search">' + AMB.glyph("search", "sm")
        + '<input class="amb-input mono" id="oq" type="search" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="A code" aria-label="Find an order" data-act="orders.find"></div>'
        + aFilter("ofil", "Show", ORDER_SIDES, "data-f", "orders.side", "", true) + '</div><div id="makerOrderList" class="ordlist"></div></div>'
        + '<div class="amb-stack ordrecord"><div class="amb-settings" id="ordnone"><h3 class="amb-settings__head">No order open</h3><ul class="amb-settings__list"><li><div class="amb-setting"><span class="amb-setting__name">Choose an order.</span></div></li></ul></div><div id="makerReview" class="ordopen"></div></div></div>'
        /* Approve is one stack of Ambient's approvals (stmt/owner.js drawDeskRows), a save bar over them once a card is
           chosen (apBarDraw), and the queue a fold shut by default, titled and counted */
        + '<section id="oApprove" class="amb-stack" data-in="orders.approve" aria-label="Rows to approve">'
        + '<p class="amb-prose" id="makerDraftStatus" role="status"></p>'
        + '<div id="makerDrafts" class="apstack"></div>'
        + '<details id="makerQueue" class="nfold"><summary class="amb-section" data-act="record.queue-toggle"><span id="makerQueueCount">0</span> <span id="makerQueueTitle">sent, waiting for the drafter</span></summary>'
        + '<div id="makerQueueReview" class="apstack" aria-live="polite"></div></details></section>'
        /* Payments is a list of rows and the open claim's card in two panes (drawMakerClaims draws both into #makerClaims), Group orders a form and its pools
           in one stack, and the mini ledger Ambient's tables, which stack by the shell's width and never scroll sideways */
        + '<section class="amb-place" data-in="orders.payments" aria-labelledby="makerClaimsTitle"><h2 class="amb-vh" id="makerClaimsTitle">Payments they say they sent</h2><div id="makerClaims" class="amb-split amb-split--panes" aria-live="polite"></div></section>'
        /* THE MINI LEDGER, three tables of the folded book in this order: Open orders, Pending orders and the latest twenty. Every other part of Orders
           is shut while it shows (stmt/owner.js, loadLedger). */
        + '<div id="oLedger" class="amb-stack" data-in="orders.ledger"><p class="amb-field__hint" id="ledgerStatus" role="status">Reading.</p><section class="amb-stack ledgrp" id="led-tie" aria-label="Order and book"></section>'
        /* the three parts are ONE table, a <tbody> a part opened by its group row
         (stmt/owner.js drawLedger), so they share one head and one set of widths */
        + '<section class="amb-stack ledgrp" id="led-book" aria-label="Orders on the book"></section></div>'
        + "</div></div>"
        /* CUSTOMERS: the people. Accounts is S9 9.2's list, one list for what Send and Review were: found by a word, narrowed by a
           filter, and a row opens the account beside the list from 860px, in its place below it on a phone. */
        + '<div id="oCustomers" class="aplace amb-place" data-in="customers" hidden>'
        + aHero("Customers") + aHead(adminParts("customers", test), { acts: !test }) + aSay("mFoot", "customers.accounts", saleAdd() + sayAdd("New", "New customer", "acct.new"))   /* the count of accounts */
        + '<div class="abody amb-place">'
        + '<div id="oAccts" class="amb-place" data-in="customers.accounts">'
        /* a notice leads, money first, then the find field and the filters, counted, as Ambient's Search and Filters; the accounts are
           rows in the first pane and the open account the second, which holds its one main action at its foot */
        /* only the filters stand before the split; the summary notice, the find field and the sent count head the first pane */
        /* the filters narrow the accounts, so their menu stands beside the find field at the head of the list */
        + '<div class="amb-split amb-split--panes amb-split--alone asplit"><div id="rlist" class="amb-stack alist"><div class="afhead">'
        + '<div class="afind"><div class="amb-search">' + AMB.glyph("search", "sm")
        + '<input class="amb-input mono" id="rq" type="search" autocapitalize="none" autocorrect="off" '
        + 'spellcheck="false" placeholder="A code" aria-label="Find an account by code or username" data-act="acct.find"></div>' + aFilter("afil", "Show", ADMIN_FILTERS, "data-f", "acct.filter", "", true) + '</div>'
        + '<p class="amb-field__hint" id="scount" hidden></p></div></div><div id="aside" class="amb-stack">'
        + '<div class="amb-settings" id="anone"><h3 class="amb-settings__head">No account open</h3><ul class="amb-settings__list"><li><div class="amb-setting"><span class="amb-setting__name">Choose an account.</span></div></li></ul></div><div id="aopen" hidden></div></div></div>'
        + "</div>"
        /* Messages is a notice and two panes, the threads and the one open, which ends in its compose box as its foot */
        + '<div class="chatgrid amb-place" data-in="customers.messages"><h2 id="makerChatTitle" class="amb-vh">Messages</h2>' + aSay("makerChatStatus", null, test ? "" : sayAdd("Tell", "Tell customers", "chat.tell"))
        /* one message into many chats is the lede's action; not on the test surface, whose chats are the practice accounts' */
        + '<div class="amb-stack">'
        /* the search over the chats, by a code, an order's reference or words said; Ambient's find field alone (a find row, .afind, is a code's find with its Show pill) */
        + '<div class="amb-search">' + AMB.glyph("search", "sm")
        + '<input class="amb-input" id="chatq" type="search" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Search" aria-label="Search the chats by code, order or words" data-act="chat.find"></div></div>'
        + '<div class="amb-split amb-split--panes amb-split--alone chatsplit"><div id="makerChatList" class="amb-stack"></div><div id="chatside" class="amb-stack">'
        + '<p class="amb-empty" id="chatnone">Choose a thread.</p><div id="makerChatOpen" hidden></div></div></div></div>'
        + '<div id="oCards" class="amb-stack" data-in="customers.associates">'
        + '<h2 class="amb-section">Associates report card</h2>'
        + '<p class="amb-field__hint" id="ccount"></p>'
        + '<div id="clist" class="amb-stack"></div>'
        + "</div>"
        + "</div></div>"
        /* VENDORS, the mirror of Customers. Its first part is the list and the vendor's page beside it from 960px and in the list's place below it (the same
           two panes, drawn by the same functions, stmt/owner.js partyList and partyOpen with the side vendor); its second, Compare, a book's vendors a column. The notice leads, then New vendor, the find field and the filters, counted. */
        + '<div id="oVendors" class="aplace amb-place" data-in="vendors" hidden>'
        + aHero("Vendors") + aHead(adminParts("vendors", test), { acts: !test }) + aSay("vlead", "vendors.vendors", sayAdd("New", "New vendor", "vend.new"))
        + '<div class="abody amb-place">'
        + '<div id="oVend" class="amb-place" data-in="vendors.vendors">'
        + '<div class="amb-split amb-split--panes amb-split--alone asplit"><div id="vlist" class="amb-stack alist"><div class="afhead">'
        + '<div class="afind"><div class="amb-search">' + AMB.glyph("search", "sm")
        + '<input class="amb-input mono" id="vq" type="search" autocapitalize="none" autocorrect="off" '
        + 'spellcheck="false" placeholder="A code" aria-label="Find a vendor" data-act="vend.find"></div>' + aFilter("vfil", "Show", VENDOR_FILTERS, "data-f", "vend.filter", "", true) + '</div>'
        + '<p class="amb-field__hint" id="vcount" hidden></p></div></div><div id="vside" class="amb-stack">'
        + '<div class="amb-settings" id="vnone"><h3 class="amb-settings__head">No vendor open</h3><ul class="amb-settings__list"><li><div class="amb-setting"><span class="amb-setting__name">Choose a vendor.</span></div></li></ul></div><div id="vopen" hidden></div></div></div>'
        + "</div>"
        + '<div id="vCompare" class="amb-place" data-in="vendors.compare"></div>'
        + "</div></div>"
        /* SHOP: the counter itself. The practice accounts are the two he opens to try the customer's page. */
        + '<div id="oShop" class="aplace amb-place" data-in="shop" hidden>'
        + aHero("Settings") + aHead(adminParts("shop", test), { acts: !test })
        + '<p class="amb-vh">The counter itself: its hours, the notice, the practice accounts and how this device looks.</p>'
        + '<div class="abody amb-place">' + (test ? "" : aSettings())   /* a test page has no Settings to open */
        /* FOR NOW FIRST, where the bar's hours chip lands, then the week; every part of Hours a group of settings.
         Hours is Ambient's panes, Now, the week of spans, the points and Help in the first stack, the open day in the second, its one foot Done */
        + '<div class="amb-split amb-split--panes amb-split--alone hsplit" data-in="shop.hours"><div class="amb-stack">'
        + '<h2 id="makerHoursTitle" class="amb-vh">Shop hours</h2>'
        + '<section id="makerNowCard" class="anow" aria-label="Now"><div id="makerNow"><p class="amb-settings__foot" id="makerHoursStatus">Reading.</p></div>'
        + '<p id="makerHoursMessage" class="msg" role="status" aria-live="polite"></p></section>'
        + '<div id="makerSchedule"></div>'
        + '</div><div class="amb-stack" id="makerDayPane" aria-label="The open day"></div></div>'
        + '<div class="amb-stack" data-in="shop.points"><section class="apoints-sec" aria-labelledby="makerPointsTitle"><h2 id="makerPointsTitle" class="amb-vh">Collection points</h2>'
        + '<p class="amb-settings__foot" id="makerPointsStatus">Reading.</p>'
        + '<div id="makerPoints"></div><p id="makerPointsMessage" class="msg" role="status" aria-live="polite"></p></section></div>'
        /* what customers can reach and are shown: maintenance, the books, his presence, and the staff's day */
        + '<div class="amb-stack" data-in="shop.seen"><div id="makerSeen"></div><p id="makerSeenMessage" class="msg" role="status" aria-live="polite"></p></div>'
        /* the customer's Help, read only */
        + '<div class="amb-stack" data-in="shop.help">' + helpCard(true) + "</div>"
        + '<div class="amb-stack" data-in="shop.market"><h2 id="makerMarketTitle" class="amb-vh">Market</h2><div id="makerMarket"></div></div>'
        + '<div class="amb-stack" data-in="shop.calendar"><h2 id="makerCalTitle" class="amb-vh">Calendar</h2><div id="makerCalendar"></div></div>'
        + '<div class="amb-stack" data-in="shop.notice"><h2 id="makerBulletinTitle" class="amb-vh">Notice</h2>'
        + '<div id="makerBulletin"></div><p id="makerBulletinStatus" class="msg" role="status" aria-live="polite"></p></div>'
        /* Group orders is a part of Settings; the section, its ids and its routes are the ones Orders held */
        + '<section class="amb-stack" data-in="shop.group" aria-labelledby="makerPoolsTitle"><h2 class="amb-section" id="makerPoolsTitle">Group orders</h2>'
        + '<p class="amb-field__hint">Customers join a bulk order, and each order comes to you to agree when you close it.</p>'
        + '<div id="makerPools" class="amb-stack" aria-live="polite"></div></section>'
        /* Pricing, the two forms that were Record's Pricing part, each one row opening its sheet (stmt/owner.js formFor): the sizes the printed price list prints, and a Desk reminder hidden for a while */
        + '<div class="amb-stack" data-in="shop.pricing"><h2 id="makerPricingTitle" class="amb-vh">Pricing</h2>'
        + '<div class="amb-settings"><ul class="amb-settings__list">'
        + '<li><button type="button" class="amb-setting" data-act="shop.sizes"><span class="amb-setting__name">Printed sizes</span>' + AMB.glyph("next", "sm") + "</button></li>"
        + '<li><button type="button" class="amb-setting" data-act="shop.reminders"><span class="amb-setting__name">Desk reminders</span>' + AMB.glyph("next", "sm") + "</button></li>"
        + '</ul><p class="amb-settings__foot">Sizes on the printed price list, and a reminder the Desk shows, hidden for a while. No price moves.</p></div></div>'
        + '<div id="mTest" class="mtest amb-stack" data-in="shop.practice"></div>'
        /* This device holds the one unlock and his notifications; light and dark follow the device */
        + '<div id="oLook" class="amb-stack" data-in="shop.device"><h2 id="oLookTitle" class="amb-vh">This device</h2>'
        + '<div class="amb-settings adevice"><ul class="amb-settings__list">' + vaultRow() + (test ? "" : bioRow() + alertRow()) + (test ? "" : backupRow()) + "</ul></div>"
        + (test ? "" : '<p class="msg adev-note" id="alertNote" role="status"></p>')
        /* until Salt Admin is saved as an app on this device, how this browser saves it (owner.js keepNote) */
        + (test ? "" : '<p class="msg adev-note" id="keepNoteA" hidden></p>') + "</div>"
        + "</div></div>"
        + '<p class="msg" id="rmsg" role="status" aria-live="polite"></p></main>'
        + '<div class="amb-dock"><div id="apBar" class="apbar" hidden></div><nav class="amb-tabbar" aria-label="Salt Admin">' + (test ? TEST_PLACES : ADMIN_PLACES).map(placeBtn("amb-tab", (m, w, p) =>
          AMB.glyph(ADMIN_GLYPH[p === "messages" ? "customers" : m]) + "<span>" + w + "</span>"
          + (p ? "" : '<span class="amb-tab__count" data-count="' + m + '" aria-hidden="true" hidden></span>'))).join("")
          /* the rail runs to the screen's foot and holds the places alone; the status it carried for a day is the bar's (aHero) */
          + "</nav></div>"
        + "</div>"
        /* S9 9.7, his D13: what his page becomes when the Access session behind it has ended */
        + '<div id="aEnded" class="amb-shell" data-mood="slate" hidden><main class="amb-screen"' + AT_VERSION + '><header class="amb-hero amb-mesh">'
        + '<h1 class="amb-hero__title">Your sign-in has ended</h1><p class="amb-hero__sub">Sign in again to carry on.</p>'
        + '<div class="amb-cluster"><a class="amb-pill" href="/all" data-act="ended.sign-in">Sign in again</a></div></header></main></div>'
        /* the names Sheet, a child of the body like #aEnded: when the Access session has ended the page gives way to #aEnded alone (body.ended) */
        + vaultSheet()
      : "")
    /* THE DOOR is one shell of the system, the hero naming the app (its one name, a glass chip) over Sign in,
       and the lock screen's own form: a field for each secret, the password's Show a quiet pill beside it, one solid Sign in, then the other ways in under
       "or". His own page carries the door hidden (Access is his door) and no app name. */
    + '<div id="gate" class="amb-shell"' + (owner ? " hidden" : "") + '><main class="amb-screen"' + AT_VERSION + '>'
    + '<header class="amb-hero amb-hero--compact amb-mesh">' + (owner ? "" : wt("span", 'class="amb-chip amb-chip--glass"', "door.app"))
    + wt("h1", 'class="amb-hero__title"', "door.h") + wt("p", 'class="amb-hero__sub"', "door.lead") + "</header>"
    /* ONE FIELD FOR EACH SECRET, named as a password manager reads them, so one can
     fill the door; six boxes cannot be filled by anything but fingers */
    + '<div id="doorBox" class="amb-stack">' + maintNotice("doorMaint", owner ? "" : maint) + '<form id="f" class="amb-form" novalidate>'
    + '<label class="amb-field" for="un">' + wt("span", 'class="amb-field__label"', "door.un")
    + '<input class="amb-input" id="un" name="username" type="text" value="' + u + '" '
    + 'autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" aria-describedby="unHint">'
    + wt("span", 'class="amb-field__hint" id="unHint"', "door.unHint") + "</label>"
    /* 27 Dec 2026, his word: the eye stands inside the box, and a tap on it leaves the phone's keyboard up (Ambient 0.7.82; ambient.js turns it). The
       label stands apart, tied by for, or the eye would be read as part of the field's name */
    + '<div class="amb-field">' + wt("label", 'class="amb-field__label" for="pw"', "door.pw")
    + '<span class="amb-peek"><input class="amb-input" id="pw" name="password" type="password" '
    + 'autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" aria-describedby="pwHint">'
    + '<button type="button" class="amb-peek__eye" id="pwShow" aria-pressed="false"' + wl("door.show") + ">" + AMB.glyph("eye") + "</button></span>"
    + wt("span", 'class="amb-field__hint" id="pwHint"', "door.pwHint") + "</div>"
    /* remembering, in the words the link uses (S3 3.7): a row of settings with its switch */
    + '<div class="amb-settings"><ul class="amb-settings__list"><li><label class="amb-setting" for="rem">'
    + wt("span", 'class="amb-setting__name"', "door.rem") + '<input type="checkbox" role="switch" class="amb-switch" id="rem" checked></label></li></ul></div>'
    + wt("button", 'class="amb-pill amb-pill--block" id="go" type="submit"', "door.go")
    + '<p class="msg" id="msg" role="status" aria-live="polite"></p>'
    /* S3 fix: a remembered phone the site could not open just now tries again from here, which a saved app with no
       reload needs */
    + (owner ? "" : wt("button", 'class="amb-pill amb-pill--quiet amb-pill--block" id="remAgain" type="button" hidden', "door.again"))
    /* S3 3.11: a code from another device, or from Salt Admin at the counter. S3 fix: both inside the form's box, so
       the signed-out Sheet carries them with it */
    + (owner ? "" : wt("button", 'class="amb-pill amb-pill--quiet amb-pill--block" id="toCode" type="button"', "door.toCode"))
    /* Step 6: a passkey saved on the account opens it; drawn where the browser has passkeys */
    + (owner ? "" : wt("button", 'class="amb-pill amb-pill--quiet amb-pill--block" id="pkGo" type="button" hidden', "door.pk"))
    + "</form>" + wt("p", 'class="amb-field__hint"', "door.help")
    + "</div></main></div>"
    + (owner ? "" : linkScreen(maint) + codeScreen() + signedOutSheet() + replaceAsk() + bellSheet() + paySheet() + devSheet() + threadSheet())
    /* plan version 7 (Fable's review): Full statement on his View as them and Order as them too, the owner page being theirs read in his hands */
    + fullSheet()
    /* THE PLACES, Home first. One Ambient shell in the theme the customer chose (on <html>, lookScript); no app bar, the bell ending the head's status row; the
     screen opens on the place's hero, its name the title, whose account it is under it and the time under that; then the owner's read-only line
     on View as them and Order as them, or a lapsed session's, each a notice with its one quiet pill; then the places; then one dock. */
    + '<div id="tabs" class="amb-shell amb-shell--rail amb-shell--page amb-shell--work" hidden>'
    + '<main class="amb-screen amb-screen--docked"' + AT_VERSION + '>'
    /* the place's title alone, then its head: Orders' four views as
       row 1 on Orders alone (oTabsPaint, oTabsShow), and on every place the status row: open or closed and when that changes (todayDraw), who is signed
       in, then the bell. A customer is never shown a bare clock or Live. From 960px Ambient stands the row in the bar's
       row, beside the title (0.7.33) */
    /* the title also leads (amb-hero--lead, Ambient), large and at
     the start on a phone, as Salt Admin's does; from 960px it stands in the bar's row */
    + '<header class="amb-hero amb-hero--compact amb-hero--title amb-hero--lead amb-mesh"><p class="amb-hero__kicker" id="cKick" hidden></p>' + wt("h1", 'class="amb-hero__title" id="placeT"', "place.home") + "</header>"
    /* Orders' four views are drawn here once, hidden but on Orders (and on a phone while an order is open), their
     counts and the one pressed repainted in place (oTabsPaint); when it next opens or closes is its own span (#cWhen), kept on every phone, its day in
     the stamp's shape (stamp); the person glyph, then "Signed in as", a word a phone does without, then the username */
    + '<div class="amb-head" id="cHead"><div class="amb-segment amb-segment--tabs amb-segment--slide otabs" role="group"' + wl("ord.tabs") + ' hidden>'
    + [["all", "ord.tab.all"], ["open", "ord.tab.open"], ["pay", "ord.tab.pay"], ["done", "ord.tab.done"]].map(([k, w], i) => '<button type="button" class="amb-segment__opt" data-otab="' + k + '" aria-pressed="' + (i ? "false" : "true") + '">' + wt("span", "", w) + ' <span class="amb-segment__count"></span></button>').join("") + "</div>"
    + '<div class="amb-status" role="group"' + wl("head.status") + '><span class="amb-status__state" id="cOpen" hidden></span><span class="amb-status__time" id="cWhen" hidden></span>'
    + (owner ? "" : bellBox()) + "</div></div>"
    + '<div id="barw" class="amb-stack" hidden>'
    /* S9 9.5: on his page an account is viewed, never signed into, so the line says whose it is and that it is read only, and its one
       control takes him back to that account on Accounts. A customer's Log out is This device's, on Account (S7 7.1) */
    + (owner ? '<div class="amb-notice">' + AMB.glyph("info") + '<span><b class="amb-notice__title" id="whoacct"></b><span id="cd"></span><span id="vas">Viewing as <b id="vasU"></b>, read only</span></span>'
      + '<button type="button" class="amb-pill amb-pill--quiet amb-pill--sm" id="lock" data-act="view.back">Back to accounts</button></div>' : "")
    /* S1 1.5: a lapsed session says so where the reader is, with the one way back */
    + '<div id="lapse" class="amb-notice amb-notice--warn" role="alert" hidden>' + AMB.glyph("info") + '<span id="lapseT"></span>'
    + wt("button", 'type="button" class="amb-pill amb-pill--quiet amb-pill--sm" id="lapseGo"', "link.go") + "</div>"
    + "</div>"
    /* HOME, SHORT (his yes of 27 Dec 2026): what they owe with its one Pay under it, what needs them, their last order again or something else, their messages, and
       the rest under one shut head that names it. The notice first (S7 7.5). Each part stands in its own box, drawn afresh and put on the page only where it reads
       differently, and the box takes no place of its own (display: contents in the site layer). More is markup and its boxes are drawn one by one, so a read never shuts
       it or takes a focus out of it; from two columns its boxes stand in the second with no fold (morePlace). Nothing floats over it. */
    /* Home stands in a place of its own, so Ambient's ground under the dock follows its foot */
    + '<div class="amb-place"><div id="pHome" class="amb-split"><div class="amb-stack">' + noticeCard(bulletin)
    + '<div id="payHead" hidden></div><div id="hNeeds"></div><div id="hAgain"></div><div id="hThread"></div></div>'
    + '<div class="amb-stack"><details id="hMore" class="amb-disclose amb-disclose--fold" hidden><summary class="amb-disclose__head">' + wt("h2", 'class="amb-disclose__title"', "ho.more")
    + AMB.glyph("chevron", "sm").replace('class="', 'class="amb-disclose__mark ') + '<span id="hMoreLine" class="amb-disclose__line"></span></summary><div id="hMoreBody" class="amb-disclose__body">'
    + '<div id="hComing"></div><div id="hRate"></div><div id="hSupply"></div><div id="hPool"></div><div id="hReward"></div><div id="hYear"></div></div></details></div></div></div>'
    /* ACCOUNT, what drawAccount(el) puts in a place. Messages, then This device, then the
     statement (its one month filter placed beside the list it filters and nothing after it) under a gap of its
     own; This device stands beside them from 1080px */
    /* ACCOUNT is one stack of the system's parts: the glance and the thread row, This device and Help, then the
       statement (its Month field beside the lines it filters and nothing after it); the order is the phone's, This device above the statement, and from 960px
       the device and its help stand in a second column. The statement is drawn into #out as the system's own parts (tools/make_statements.mjs). */
    + '<div id="pStmt" hidden><div id="acct" class="acct amb-stack"><div id="aGlance"></div>'
    + '<div class="acct__main amb-stack">'
    + '<div id="mfil" class="mfil" hidden></div><p class="mfnote amb-basis" id="mfnote" role="status"></p>'
    + '<div id="out" class="amb-stack"></div>'
    + '</div>' + (owner ? "" : helpCard() + thisDevice())
    + "</div></div>"
    + '<div id="pPrices" class="amb-stack" hidden></div>'
    /* Orders is one of the screen's places (amb-place, no box of its own), so its two panes stand as the
       screen's own and scroll apart from 960px wide and 640px tall, the open order's foot at its pane's foot */
    + '<div id="pOrder" class="amb-place" hidden><div id="oPanes" class="amb-split amb-split--panes"></div></div>'
    /* the associate's own card, Rewards since S7 7.1. Its place is hidden for everybody else */
    + '<div id="pCard" class="amb-stack" hidden></div>'
    + "</main>" + placesDock() + "</div>"
    /* the copy answer is Ambient's one toast, after the shell as its guide places it (a popover in the top layer, never inside a shell that hides) */
    + '<div class="amb-toast" data-amb-toast popover="manual" aria-hidden="true"><span class="amb-toast__dot"></span><span class="amb-toast__text"></span></div>'
    + ambScript(nonce)
    + '<script nonce="' + nonce + '">'
    + CLIENT_JS.replace(/__POLL__/g, String(test ? TEST_POLL_MS : POLL_MS)).replace(/__THPOLL__/g, String(THREAD_POLL_MS))
      /* Speed Wave 2 L2: the live socket is the real site's; the test surface keeps its two-second poll and opens none */
      .replace(/__LIVE__/g, test ? "false" : "true")
      .replace("__STMT_SEAL__", () => STMT_SEAL_JS)
      /* the notice as the page was served, so the card is drawn with no request; the poll reads it again. A function
         replacement, as every splice carrying typed words: a $' or $` in the notice was read as a pattern and pasted the
         page into the script, which then did not run (S7-R2 of the stage 7 review) */
      .replace("__BULL__", () => JSON.stringify({ lines: (bulletin && bulletin.lines) || [] }).replace(/</g, "\\u003c"))
      .replace("__PAY_ACCOUNTS__", JSON.stringify(PAY_ACCOUNTS))
      /* the product marks, so the page can draw one wherever it would have written a name */
      .replace("__PSYM__", JSON.stringify(Object.assign({ _: RING }, PSYM)))
      .replace("__PSHAPE__", JSON.stringify(PSHAPE))
      /* a variant's family, whose shape, letter and hue it draws, and its name, which its coin's corners draw */
      .replace("__PFAM__", JSON.stringify(PFAM))
      .replace("__BOOKIX__", JSON.stringify(BOOK_INDEX))
      .replace("__PVAR__", JSON.stringify(PVAR))
      /* F8: each letter with its drawing, only for a product that has one */
      /* S13 13.3: every word by key, both tables, and the functions that fill them, the page's own; the marks for a
         sentence the script words again. By function, so a $ in a word is kept as typed; "<" escaped, as the notice is */
      .replace("__WORDS__", () => JSON.stringify(WORDS).replace(/</g, "\\u003c"))
      /* the device engine, its functions carried as their own source and its words as data (each function reads only its arguments
         and these three tables) */
      .replace("/*__DEVICE__*/", () => (owner ? DEVICE_JS : DEVICE_JS_BARE))
      .replace("/*__LINKS__*/", () => LINKS_JS)
      .replace("/*__FILL__*/", () => [fill, fillHtml, unitsIn, glyphOf].map(String).join("\n"))
      .replace("__GLS__", () => JSON.stringify(GLYPH))
      /* S6 6.4: the pay sheet's marks, one a rail */
      .replace("__GLYPH__", JSON.stringify({ bank: GLYPH.bank, qr: GLYPH.qr, jompay: GLYPH.jompay, copy: GLYPH.copy, cash: GLYPH.cash, star: GLYPH.star }))
      /* a delivery's time window, the Worker's own rule carried as it is (stmt/window.js), so the sheet offers
         exactly the windows the Worker takes */
      .replace("/*__PLACELINK__*/", () => "var placeLink=" + PLACE_LINK_JS + ";")
      .replace("/*__WINDOW__*/", () => [slotSpan, slotsOn, openParts, slotStart, startNeed, startedAt, payBy, slotKept, slotLoad, slotsFull].map(String).join("\n")).replace("__START__", JSON.stringify(START))
      /* S4 4.6: the open-order limit the Worker refuses at, so the page can say it before the form */
      .replace("__MAX_OPEN__", String(MAX_OPEN)).replace("__WANT_DAYS__", String(WANT_DAYS)).replace("__OPEN_STATES__", JSON.stringify(OPEN_STATES)).replace("__TEST_USERS__", JSON.stringify(TEST_USERS))
      /* S7 7.1: the places, so the script names them as the markup does */
      .replace("__PLACES__", JSON.stringify(PLACES))
      /* "<" is escaped because this one carries the master passphrase, and a "</script>" inside a
         string literal ends the block wherever it appears: the browser closes the tag first and
         reads the rest of the passphrase as page text. A function replacement, so a $ in it is kept as typed. */
      .replace("__OWNER__", () => JSON.stringify(owner || null).replace(/</g, "\\u003c"))
      /* the owner's script travels only on his route. A function replacement, so nothing in
         it is read as a $ pattern. */
      /* and with it the one distance (stmt/geo.js, engine/geo.mjs) and the delivery charge (stmt/fee.js), carried as they are, so no customer's page carries it (Fable) */
      /* and the kit's helpers, the server's own function as its source (amb, stmt/page.js ambKit) */
      .replace("/*__OWNER_JS__*/", () => (owner ? String(GEO_ENGINE.haversineKm) + "\nvar FEE=" + JSON.stringify(FEE) + ";\n" + [feePeak, feePeakFor, feeRate, feeOf].map(String).join("\n") + "\nvar amb=(" + String(ambKit) + ")(esch,Object.keys(PSYM),PFAM);\n" + OWNER_JS : ""))
      /* the test surface: the shim at the head of the script's scope, the door that signs itself in, and Salt Admin's practice mode;
         on a real page each marker is taken out, leaving the script it always was */
      .replace("/*__TS__*/", () => (test ? TEST_SHIM.replace("__TCFG__", JSON.stringify({ base: String(test.base || ""), owner: !!owner, u: test.u || "", pw: TEST_PASS })) : ""))
      .replace("/*__TS_DOOR__*/", () => (test ? TEST_DOOR : ""))
      .replace("/*__TESTING__*/false", () => (test ? "true" : "false"))
    + "</script>"
    + "</body></html>";
}

/* THE TEST SURFACE'S SHIM, spliced at the head of the script's scope on a page under /all/test alone. Its
   names shadow the browser's for everything in the script: fetch puts a request under the base (Salt Admin's /all/maker/ under
   /all/test/maker/), refuses any other /all road or a full address, and after a write that went through tells the other pane on the
   channel salt-test, which re-reads at once; localStorage and sessionStorage keep their keys under salt-test:, so a sign-in here never
   clears a real phone's memory (the look is read through from the real key when this pane has none of its own); navigator has no
   service worker and no credentials, so no worker, push or passkey is ever registered. No backtick and no lone backslash: it is
   spliced into the page's script as it is. */
const TEST_SHIM = `
  var TCFG=__TCFG__;
  var TS=(function(){
    var real=window.fetch.bind(window), P='salt-test:', hooks=[], ch=null;
    try{ ch=new BroadcastChannel('salt-test'); ch.onmessage=function(){ hooks.forEach(function(f){ try{ f(); }catch(e){} }); }; }catch(e){ ch=null; }
    function under(p){
      if(typeof p!=='string'||p.charAt(0)!=='/'||p.charAt(1)==='/') return null;
      if(p.indexOf('/all/maker/')===0) return TCFG.owner?'/all/test/maker/'+p.slice(11):null;
      if(TCFG.owner||p==='/all'||p.indexOf('/all/')===0) return null;
      return TCFG.base+p;
    }
    async function tfetch(p, o){
      /* this phone's own things (devices, a remembered phone, passkeys, push, hand-overs, slips) are answered here, never sent */
      if(!TCFG.owner&&typeof p==='string'&&/^[/](devices|remember|passkey|push|handover|slip|open-link)([/]|$)/.test(p))
        return new Response(JSON.stringify({ok:false, error:'Not on the test surface.'}), {status:404, headers:{'content-type':'application/json'}});
      var to=under(p);
      if(to==null) throw new TypeError('Not on the test surface.');
      var r=await real(to, o), m=String((o&&o.method)||'GET').toUpperCase();
      if(r.ok&&m!=='GET'&&ch){ try{ ch.postMessage({at:Date.now()}); }catch(e){} }
      return r;
    }
    function store(name){
      var s=null; try{ s=window[name]; }catch(e){ s=null; }
      function keys(){ var out=[]; for(var i=0;i<s.length;i++){ var k=s.key(i); if(k&&k.indexOf(P)===0) out.push(k.slice(P.length)); } return out; }
      var api={
        getItem:function(k){ return s.getItem(P+k); },
        setItem:function(k,v){ s.setItem(P+k,String(v)); },
        removeItem:function(k){ s.removeItem(P+k); },
        key:function(i){ var a=keys(); return i<a.length?a[i]:null; },
        clear:function(){ keys().forEach(function(k){ s.removeItem(P+k); }); }
      };
      return new Proxy(api,{
        ownKeys:function(){ return keys(); },
        getOwnPropertyDescriptor:function(t,k){ return keys().indexOf(k)>=0?{value:api.getItem(k),enumerable:true,configurable:true,writable:true}:undefined; },
        get:function(t,k){ if(k==='length') return keys().length; if(Object.prototype.hasOwnProperty.call(api,k)) return api[k]; return typeof k==='string'?api.getItem(k):undefined; }
      });
    }
    var nav=new Proxy(window.navigator,{
      has:function(t,k){ return k==='serviceWorker'||k==='credentials'?false:(k in t); },
      get:function(t,k){ if(k==='serviceWorker'||k==='credentials') return undefined; var v=t[k]; return typeof v==='function'?v.bind(t):v; }
    });
    return {fetch:tfetch, local:store('localStorage'), session:store('sessionStorage'), nav:nav, on:function(f){ hooks.push(f); }};
  })();
  var fetch=TS.fetch, localStorage=TS.local, sessionStorage=TS.session, navigator=TS.nav;
  TS.on(function(){
    if(OWNER){ loadMaker(true); loadMakerClaims(true); loadMakerThreads(true); }
    else if(session) refresh();
  });
`;
/* the customer view on the test surface: the door is filled with the account the shell names and the published test password, and sent;
   the remembered phone, the link, the hand-over and the saved app's code never run */
const TEST_DOOR = `
    gate.hidden=false;
    var remBox=document.getElementById('rem'); if(remBox) remBox.checked=false;
    if(TCFG.u){ un.value=TCFG.u; pw.value=TCFG.pw; document.getElementById('f').dispatchEvent(new Event('submit',{cancelable:true})); }
    return;
`;

/* Kept as one string rather than a file so the whole page is a single Worker response with a
   single nonce, and so nothing about a statement is ever a fetchable asset. */
const CLIENT_JS = `
(function(){/*__TS__*/
  /* A delivery's sheet showed no Review: THE BUNDLER'S __name, DOING NOTHING. wrangler bundles the Worker with
     esbuild's keepNames, which writes __name(f, "f") inside every function that declares a named function or names an arrow, and this page
     carries some Worker functions as their own source (slotSpan, slotsOn and openParts for the windows, and the one distance and the delivery charge on his page). Each
     arrived calling a __name the page never had, so every delivery sheet threw at its windows and drew neither When nor Review. */
  var __name=function(f){ return f; };
  /* THE TICKET INVALIDATES A FLOW THAT IS NO LONGER WANTED. A submit takes
     about a second in PBKDF2, and go.disabled does not stop the Enter key submitting a form at
     all, so a reader who presses Enter twice has two flows in the air. Without the ticket: they tap Lock now,
     the page locks, and seconds later the second response lands and puts the whole statement
     back on screen with the countdown restarted, on a phone they have put down; the three-minute expiry
     does the same. Every await below is followed by a ticket
     check, and lock() bumps the ticket, so anything still in flight lands on nothing. */
  var POLL_MS=__POLL__, bundle=null, at=0, ticket=0, busy=false;
  /* drawn from what the page was served with, read again every sixth poll. One line at a time, the next every BULL_MS, and Pause to hold it; under reduced motion every line stands and neither
   Pause nor a timer is drawn. The lines are spans of the one notice, the others hidden while it turns,
   with no dots (Ambient has no part for them). The card is never a live region. */
  var BULL=__BULL__, bullN=0, BULL_MS=6000, bullAt=0, bullHeld=false, bullTimer=null, bullAll=true;
  function bullStill(){ try{ return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ return false; } }
  function bullShow(){
    var box=document.getElementById('bull'); if(!box) return;
    [].forEach.call(box.querySelectorAll('.hline'),function(p,i){ p.hidden=!bullAll&&i!==bullAt; });
  }
  /* the card stands only while it has something to say: the hours read, or a notice */
  function todayShow(){ var t=document.getElementById('today'), o=document.getElementById('todayNote'), b=document.getElementById('bull'); if(t&&o&&b) t.hidden=o.hidden&&b.hidden; }
  function bullTurn(){ var n=(BULL.lines||[]).length; if(bullHeld||n<2) return; bullAt=(bullAt+1)%n; bullShow(); }
  function bullDraw(b){
    BULL=b||{lines:[]};
    var box=document.getElementById('bull'); if(!box) return;
    var lines=BULL.lines||[], still=bullStill(), turns=lines.length>1&&!still;
    box.hidden=!lines.length; todayShow();
    var ls=box.querySelector('.hlines'), pz=box.querySelector('.hpause');
    ls.textContent='';
    if(bullAt>=lines.length) bullAt=0;
    bullAll=!turns;
    lines.forEach(function(l){ var p=document.createElement('span'); p.className='hline'; p.textContent=l; ls.appendChild(p); });
    pz.hidden=!turns;
    bullShow();
    if(bullTimer){ clearInterval(bullTimer); bullTimer=null; }
    if(turns) bullTimer=setInterval(bullTurn,BULL_MS);
  }
  (function(){
    var bx=document.getElementById('bull'), pz=bx&&bx.querySelector('.hpause'); if(!pz) return;
    pz.addEventListener('click',function(){
      bullHeld=!bullHeld; pz.setAttribute('aria-pressed',bullHeld?'true':'false');
      pz.setAttribute('aria-label',tw(bullHeld?'bull.play':'bull.pause')); pz.setAttribute('data-wl',bullHeld?'bull.play':'bull.pause'); pz.setAttribute('data-w',bullHeld?'bull.play':'bull.pause');
      pz.textContent=tw(bullHeld?'bull.play':'bull.pause');
    });
  })();
  /* the open or closed line, off /hours: Open until the next change, or Closed and when it opens; nothing while the hours are not read */
  function hhmm(iso){ try{ var k=klBits(iso); return k.hour+':'+k.minute; }catch(e){ return ''; } }
  function sameDay(iso){ try{ var a=klBits(iso), b=klBits(new Date().toISOString()); return a.day===b.day&&a.month===b.month&&a.year===b.year; }catch(e){ return false; } }
  function todayDraw(){
    var chip=document.getElementById('cOpen'), note=document.getElementById('todayNote'), line=document.getElementById('todayLine'); if(!chip||!note||!line) return;
    var h=counterHours, known=!!h&&!hoursError&&typeof h.open==='boolean';
    chip.hidden=!known;
    var wn0=document.getElementById('cWhen'); if(!known&&wn0){ wn0.textContent=''; wn0.hidden=true; }
    var kick=document.getElementById('cKick'); if(kick) kick.hidden=!known;
    if(!known){ chip.textContent=''; if(kick) kick.textContent=''; homePart('hAgain',homeAgain()); todaySay(); return; }
    /* open or closed is the status row's chip on every place, a dot and its word, the gain's colour while open, and when that changes
       stands beside it in #cWhen, which every phone keeps; the Today card keeps what it means for an order */
    var at=h.open?h.nextChange:h.nextOpen;
    chip.className='amb-status__state'+(h.open?' amb-status__state--pos':'');
    chip.textContent=''; chip.appendChild(el('span','amb-chip__dot'));
    chip.appendChild(el('span','amb-status__label',tw(h.open?'today.open':'today.closed')));
    /* when it changes stands in its own span, which every phone draws: until 22:00, or opens 25 Nov 2026, 09:00 (stamp) */
    var wn=document.getElementById('cWhen'); if(wn){ wn.textContent=at?tw(h.open?(sameDay(at)?'head.until':'head.untilOn'):(sameDay(at)?'head.opens':'head.opensOn'),{t:hhmm(at), d:stamp(at)}):''; wn.hidden=!wn.textContent; }
    /* under 960px the row is not drawn: the same words stand as one small line over the title, on every place */
    if(kick) kick.textContent=tw(h.open?'today.open':'today.closed')+(wn&&wn.textContent?(h.open?' ':', ')+wn.textContent:'');
    homePart('hAgain',homeAgain()); todaySay();
  }
  /* WHAT OPEN OR CLOSED MEANS FOR AN ORDER IS SAID ONCE: open, under Home's Something else, where the order starts; closed, or where that row is not drawn (his view, a new
     account), in the notice; under the overdue hold nowhere, since no order can be made */
  function hoursOpen(){ var h=counterHours; return !!h&&!hoursError&&h.open===true; }
  function todaySay(){
    var note=document.getElementById('todayNote'), line=document.getElementById('todayLine'), h=counterHours, known=!!h&&!hoursError&&typeof h.open==='boolean'; if(!note||!line) return;
    var there=known&&(hold||h.open&&!!document.querySelector('#hAgain [data-start="other"]'));
    line.textContent=known&&!there?tw(h.open?'today.openB':'today.closedB'):''; note.hidden=!known||there; todayShow();
  }
  /* the test account asks on its session, and is answered the fixture's notice while none of his is set (stmt/testfix.js) */
  var TESTS=__TEST_USERS__;
  async function bullRead(){
    try{
      var r=await fetch('/bulletin',{cache:'no-store',headers:TESTS.indexOf(user)>=0&&session?{'X-Stmt-Session-Token':session}:{}}); var j=await r.json();
      if(!j||!j.ok) return;
      if(JSON.stringify(j.lines||[])!==JSON.stringify(BULL.lines||[])) bullDraw({lines:j.lines||[]});
    }catch(e){}
  }
  window.bullDraw=bullDraw; window.bullRead=bullRead;   /* reachable from outside the closure, which is how the suite drives them */
  bullDraw(BULL);
  var PAY=__PAY_ACCOUNTS__;
  var session='', user='', prices=null, orders=[], pools=[], poll=null, tab='home', draft={}, counterHours=null, hoursError=false;
  var startPlace='';   /* the place a tap that promised their last place carries into the sheet it opens, spent on opening */
  /* S6 6.5: the account's own claims, money said to be sent on To pay now rather than on an order (GET /orders) */
  var claims=[];
  /* S3 3.5: the content key the account was opened with, so a return re-reads it without asking for anything */
  var curCk=null;
  var offBooks=[];   /* the books he has turned off, as the last answer said them; an answer that says none leaves them */
  /* the associate's own card, opened from their record like the price list */
  /* cardMonth: null opens on the newest month, '' is All ('' was both, so All showed the newest) */
  var card=null, cardMonth=null;
  /* whether this account may order on behalf of a friend. It draws one tick and nothing
     else; where a row books is the desk's decision, and it checks it against its own roster. */
  var assoc=false;
  var ADMIN=location.pathname==='/admin', admin=0, adminBusy=false,
    adminTried=ADMIN&&new URLSearchParams(location.search).has('retry'),
    adminNote='', adminName='';
  /* null for a customer; {master,accounts} for the owner, on the Access-gated route only */
  var OWNER=__OWNER__;
  /* every [data-clock] shows the time in Kuala Lumpur, digits only; painted on the
     minute and again whenever the page comes back into view, since a phone sleeps its timers */
  (function(){
    function clockPaint(){
      var p={};
      try{ new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
        .formatToParts(new Date()).forEach(function(x){ p[x.type]=x.value; }); }catch(e){ return; }
      var t=p.hour+':'+p.minute;
      [].forEach.call(document.querySelectorAll('[data-clock]'),function(n){ n.textContent=t; });
      if(window.barDraw) window.barDraw();
    }
    function clockTick(){ clockPaint(); setTimeout(clockTick,60000-Date.now()%60000+50); }
    clockTick();
    document.addEventListener('visibilitychange',function(){ if(!document.hidden) clockPaint(); });
  })();
  /* S3: the device, read once. The words say phone on a phone and computer on anything else (nothing says phone
     on a laptop), in the markup's .dev words and in every line the script writes. */
  var UA=navigator.userAgent||'';
  var IOS=/iPhone|iPad|iPod/.test(UA)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  /* S3 fix: an iPad is called one, and its Safari's Share is not at the foot, so the Sheet's position line is left off */
  var IPAD=/iPad/.test(UA)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  var DEV=IPAD?'iPad':/Mobi|Android|iPhone|iPod/.test(UA)||IOS?'phone':'computer';
  /* already kept as an app: nothing teaches how to keep it */
  var STANDALONE=false;
  try{ STANDALONE=(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true; }catch(e){}
  /* the device engine (engine/device.mjs, carried as stmt/device.js): this device and browser, and the way to notifications
     and to saving the app on it; a customer's page carries its functions alone, every word it draws being a key's */
  /*__DEVICE__*/
  /*__LINKS__*/
  var DEVD=DEVICE.deviceOf({ua:UA, platform:navigator.platform, touch:navigator.maxTouchPoints, standalone:STANDALONE, brave:!!navigator.brave});
  /* ---- S13 13.3: EVERY WORD BY KEY, from one table a language (stmt/words.js) ----------------
     tw(k,s) is a key's words with its slots filled, twh(k,s) the same as markup, and a key the reader's language lacks is
     English's, never the key's name. A slot may be a function of the language its words were found in, so a date or a
     size inside a sentence is in the sentence's language, and one standing alone in the reader's. setW(x,k,s) words an
     element and keeps its key and slots on it (data-w); the markup's keyed
     elements are the server's. A refusal is worded from its code (wErr), the Worker's English standing for one unknown. */
  var WORDS=__WORDS__, LANG='en';
  /*__FILL__*/
  function has(L,k){ return !!WORDS[L]&&Object.prototype.hasOwnProperty.call(WORDS[L],k); }
  function wordIn(L,k){ return has(L,k)?WORDS[L][k]:has('en',k)?WORDS.en[k]:''; }
  function lgOf(k){ return has(LANG,k)?LANG:'en'; }
  function word(k){ return wordIn(LANG,k); }
  function devIn(L){ return DEV==='iPad'?'iPad':wordIn(L,'dev.'+DEV); }
  function tw(k,s){ return fill(word(k), Object.assign({dev:devIn}, s), lgOf(k)); }
  var GLS=__GLS__, GLF={dots:true, vdots:true};
  function esch(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function twh(k,s,px){
    var o={dev:function(L){ return '<span class="dev">'+esch(devIn(L))+'</span>'; }};
    Object.keys(GLS).forEach(function(n){ o[n]=glyphOf(GLS,GLF,n,px||22); });
    return fillHtml(word(k), Object.assign(o,s), lgOf(k));
  }
  function setW(x,k,s){
    if(!x) return x;
    x.setAttribute('data-w',k); x._ws=s||null;
    var h=twh(k,s,+x.getAttribute('data-gs')||22); if(x.innerHTML!==h) x.innerHTML=h;
    return x;
  }
  /* a refusal stands alone beside its control, so it is said as a sentence: the Worker's words are a clause, lower case
     with no stop, in either language (MY12 of the stage 13 review) */
  function sentence(t){ t=String(t||''); if(!t) return t; t=t.charAt(0).toUpperCase()+t.slice(1); return /[.!?]$/.test(t)?t:t+'.'; }
  /* the Worker's English stands only for a refusal it coded (S13), never for a body with no code: a
     fault's own words ("no KV") are not a customer's. His page keeps them. */
  function wErr(b,fb,s){ var c=b&&b.code; return sentence(c&&has('en','e.'+c)?tw('e.'+c,b.vars):b&&b.said?tw(b.said):(b&&b.error&&(c||OWNER)?b.error:'')||(fb?tw(fb,s):'')); }
  /* and a 5xx is the site being busy, whatever its body says, unless it carries a refusal this table words */
  function busyOr(status,j){ return status>=500&&!(j&&j.code&&has('en','e.'+j.code))?{ok:false, said:'x.busy', busy:true}:j; }
  /* a date or a size in a sentence, said in the sentence's language */
  function Dd(f,x){ return function(L){ return f(x,L); }; }
  function Uq(q,u){ return function(L){ return unitsOf(q,u,L); }; }
  function Bq(product,q,u){ return function(L){ var v=pvar(product), w=unitsOf(q,u,L); return v?v+', '+w:w; }; }   /* an order's name tells Jelly 100 from Black 200 */
  function Wk(k){ return function(L){ return wordIn(L,k); }; }
  /* a note kept to be shown later (draft.pushNote) is kept unworded, so it is said in the language of the place it shows in */
  function noteSaid(x){ return typeof x==='function'?x(LANG):(x||''); }
  /* the device's word, drawn into the markup as served */
  [].forEach.call(document.querySelectorAll('.dev'), function(x){ x.textContent=devIn(LANG); });
  /* an account he opened under the master is READ ONLY. It has no session, so its
     orders and links come from his own gated route, and nothing on it places, pays, sends or withdraws. */
  var view=false;
  /* his read-only view with ordering live. His Order for them sets
     actWant before it opens their account by the master; Prices, the basket, Home's starts, Order again and the order sheet then work as
     theirs do, Place going through his own route (stmt/owner.js actPlace), and their hold does not stop him. Everything else stays read
     only: no Pay, claim, Cancel, thread, device or passkey. ro() is the read-only test the ordering guards read. */
  var actMsg=null;   /* the customer's message he is making into an order (stmt/owner.js msgOpen): whose, its words, its moment, the order it was said on and where the chat stood */
  var act=false, actWant=false, actBuyers=null;   /* plan version 4: their customers' codes, read once on his first A friend */
  function ro(){ return view&&!act; }
  var roster=document.getElementById('roster'), rq=document.getElementById('rq'),
      rlist=document.getElementById('rlist'), rmsg=document.getElementById('rmsg'),
      whoacct=document.getElementById('whoacct');
  var gate=document.getElementById('gate'), out=document.getElementById('out'),
      msg=document.getElementById('msg'), pw=document.getElementById('pw'),
      un=document.getElementById('un'), go=document.getElementById('go'),
      barw=document.getElementById('barw'), cd=document.getElementById('cd'),
      acctEl=document.getElementById('acct'), mfil=document.getElementById('mfil'), mfnote=document.getElementById('mfnote'),
      tabs=document.getElementById('tabs'),
      pStmt=document.getElementById('pStmt'), pPrices=document.getElementById('pPrices'),
      pOrder=document.getElementById('pOrder'), pCard=document.getElementById('pCard'),
      pHome=document.getElementById('pHome');
  /* S7 7.1: THE PLACES. Each is a button on the rail and one on the App bar, both carrying data-t; tCard is the rail's
     Rewards, whose hidden says whether this account has the place (stmt/owner.js reads it) */
  var PLACES=__PLACES__, PANEL={home:pHome, prices:pPrices, order:pOrder, stmt:pStmt, card:pCard};
  function placeBtns(t){ return document.querySelectorAll('button[data-t="'+t+'"]'); }
  function placeHide(t,on){ [].forEach.call(placeBtns(t),function(b){ b.hidden=on; }); }
  var tCard=placeBtns('card')[0];
  /* ---- OVER THE LINE, THE ACCOUNT IS A PAY SCREEN ------------
     "If someone owes more than 100, their account will only lead them to a pay screen, which
     states: please pay the overdue amount before making another order." What they owe is sealed
     inside their own live statement (tools/make_statements.mjs), the same figure its footer reads,
     so nothing about the book is in the store in the clear to decide it with. Over the line, the
     account leads with what to pay, the order form is not offered, and the statement stays one tap away,
     because a figure to pay is only fair beside the orders it is made of. It lifts on its own: the
     next publish after the payment is recorded writes a smaller figure.
     S6 6.7, HIS D9: THE LINE COUNTS ONLY WHAT IS PAST ITS TERM, the sealed pay.overdue, never
     what is owed (a delivery made yesterday is owed, not overdue). The page shows each part with the day it
     fell due, Prices stays readable, and a claim waiting on him reopens ordering: his acknowledgement of the
     next order is still the check.
     HIS INSTRUCTION: ANY AMOUNT past its term holds, and the term is three days from the day the goods
     were collected or delivered (the publish's due); D9's 100 line is retired. */
  var hold=false, hidePrices=false, locked=false;
  /* S6: what the live statement seals beside owed (tools/make_statements.mjs payDue): to pay now, overdue and
     coming up, each part with its dates. Read, never priced here. */
  var payDue=null, liveAt='';
  /* THE MESSAGE GOES WHERE THE READER IS LOOKING. #msg lives inside the gate, so on the owner's
     route, where the gate is hidden behind the roster, every "Checking..." and every refusal was
     written into a hidden element. Both are written; only one is on screen. */
  /* a named expression, not a second declaration of say beside the carried Ambient script's own (S3 fix's census) */
  var say=function pageSay(t,cls){
    var m=(OWNER&&rmsg)?rmsg:msg;
    m.textContent=t||''; m.className='msg'+(cls?' '+cls:'');
  };
  var b64d=function(s){ var raw=atob(s), a=new Uint8Array(raw.length);
    for(var i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i); return a; };
  /* the same normalisation the Worker applies: case and punctuation are forgiven */
  function norm(s){ s=String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
    return s.length===8 ? s.slice(0,4)+'-'+s.slice(4) : ''; }

  /* ---- THE DOOR: ONE FIELD FOR EACH SECRET --------------------------------
     A password manager fills them by their names; Show unmasks the password; a paste keeps only what the field
     takes, so pasting the whole message into the password keeps the password and nothing else; and a symbol the
     alphabet never uses is caught on this phone before anything is sent, which says nothing about any account.
     Every refusal from the site is still its one answer. The owner's roster fills the same two fields with the
     master; only his page sends it as one, so the master still cannot be typed at a customer's door. */
  function clean(t){ return String(t||'').toLowerCase().replace(/[^a-z0-9]/g,''); }
  /* A PRODUCT IS A MARK, NOT A WORD. Drawn, never written,
     and never labelled either: naming it in aria would put the word back for half the readers. */
  var PSYM=__PSYM__, PSHAPE=__PSHAPE__, PFAM=__PFAM__, PVAR=__PVAR__;
  /* A VARIANT IS DRAWN AS ITS FAMILY'S MARK (pfam), its name (pvar) tiny in the coin's free corners; the server's famOf and pvarOf */
  function pfam(product){ var k=String(product||'').toLowerCase(); return Object.prototype.hasOwnProperty.call(PFAM,k)?PFAM[k]:k; }
  function pvar(product){ var k=String(product||'').toLowerCase(); return Object.prototype.hasOwnProperty.call(PVAR,k)?PVAR[k]:''; }
  /* A SIZE BESIDE ITS MARK IS NAMED BY THE MARK'S SHAPE (his yes of 27 Dec 2026, over C19 of 12 Oct: a mark with no word beside it asks what it is): Cube, 1 unit. The shape's
     word alone, off PSHAPE: never a product's word. A variant's own name stays in its coin for the eye (19 Dec 2026) and is told to a reader after its shape, Capsule Jelly 100, 4 units.
     bookUnits is those words whole, for a sentence with no mark beside it */
  function bookUnits(product,q,u){ return pshape(product)+', '+unitsOf(q,u); }
  function shapeName(product,cls){ var s=el('span',cls||null,shapeWord(product)), v=pvar(product); s.setAttribute('data-named',''); if(v) s.appendChild(el('span','amb-vh',' '+v)); return s; }
  function bookTitle(product,q,u,after){ var s=shapeName(product); s.appendChild(document.createTextNode(', '+unitsOf(q,u)+(after||''))); return s; }
  /* a variant's word and number, its coin's superscript and subscript: Black 200 is Black and 200 (pvarParts' twin) */
  function pvarParts(v){ var m=/^(.*[^ ])[ ]+([0-9][0-9.,]*)$/.exec(String(v||'')); return m?{word:m[1], num:m[2]}:{word:String(v||''), num:''}; }
  /* S13: a mark's name is the table's, by its shape (shape.<Shape>), so a screen reader says it in the reader's language; a variant's name follows it */
  function shapeWord(product){ var n=PSHAPE[pfam(product)]||PSHAPE._; return wordIn(LANG,'shape.'+n)||n; }
  function pshape(product){ var v=pvar(product); return shapeWord(product)+(v?' '+v:''); }
  /* psymSvg's twin; the aria stays the shape */
  function psym(product,px){
    var NS='http://www.w3.org/2000/svg', k=pfam(product);
    var svg=document.createElementNS(NS,'svg');
    svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('width',px); svg.setAttribute('height',px);
    svg.setAttribute('class','psym'); svg.setAttribute('aria-hidden','true'); svg.setAttribute('focusable','false');
    var d=document.createElementNS(NS,'path');
    d.setAttribute('d',PSYM[k]||PSYM._);
    d.setAttribute('fill','none'); d.setAttribute('stroke','currentColor'); d.setAttribute('stroke-width','1.4');
    d.setAttribute('stroke-linejoin','round'); d.setAttribute('stroke-linecap','round');
    svg.appendChild(d);
    return svg;
  }
  /* THE MOVE TO AMBIENT: a book's mark standing alone is the mark thumb (markThumb, below): the ring in the book's hue by its index here, the
     app's own drawing, never a product word. The coin of plan version 10 (the salt- ring and its stylesheet rules) is gone from the page. */
  var COINB=Object.keys(PSYM).filter(function(k){ return k!=='_'; });
  /* a statement line's book (data-b): its place in BOOK_INDEX, a list that only grows (tools/make_statements.mjs writes the same list) */
  var BOOKIX=__BOOKIX__;
  /* a book's heading: its mark and its shape's name (and its light, where it has one) */
  function pmarkHead(tag,product){
    var h=el(tag,'pmark'); h.setAttribute('aria-label',pshape(product)); h.appendChild(markThumb(product,'md')); h.appendChild(shapeName(product,'pmark__name'));
    return h;
  }
  /* A VARIANT'S MARK IN A SENTENCE CARRIES ITS WORD AS A SUPERSCRIPT AND ITS NUMBER AS A SUBSCRIPT, Jelly over the 20px mark's
     left and 100 under its right, never written beside it; both hidden, so a reader hears the shape and the variant in words (Capsule Jelly 100,) */
  function pvMark(into,product,px){
    var v=pvar(product), e=v?pvarParts(v):null, sup=function(tag,t){ var s=el(tag,'pvs',t); s.setAttribute('aria-hidden','true'); return s; };
    if(e) into.appendChild(sup('sup',e.word)); into.appendChild(psym(product,px)); if(e&&e.num) into.appendChild(sup('sub',e.num));
    into.appendChild(el('span','sr',shapeWord(product)+(v?' '+v+',':'')));
    return into;
  }
  /* a mark leading a note: the lines of a sheet that several products share; a reader is told the shape and nothing but the mark is drawn */
  function markLead(product,px){
    var f=document.createDocumentFragment(); pvMark(f,product,px); f.appendChild(document.createTextNode(' '));
    return f;
  }
  /* IN A CARD THE MARK IS A BUTTON AND ITS CAPTION SITS UNDER IT, the size in words ("2.5 units"); a reader hears the shape and the size
     once (mtileSvg's twin), and the caption under a mark says the size alone. */
  function mtile(product,q,u,px){
    var w=el('span','mtile'), words=unitsOf(q,u); w.appendChild(el('span','sr',pshape(product)+(pvar(product)?',':'')+' '+unitsOf(q,u)));   /* Capsule Jelly 100, 4 units, as mtileSvg says it */
    w.appendChild(px&&px<28?psym(product,px):markThumb(product,'md'));
    var f=el('span','mq',words); f.setAttribute('aria-hidden','true'); w.appendChild(f);
    return w;
  }
  var ALPHA=/[^23456789abcdefghjkmnpqrstvwxyz]/;
  var UN_IN=/(?:^|[^a-z0-9_-])([a-z0-9]{4})[- ]([a-z0-9]{4})(?![a-z0-9_-])/;
  var PW_IN=/(?:^|[^a-z0-9_-])([a-z0-9]{4})[- ]([a-z0-9]{4})[- ]([a-z0-9]{4})[- ]([a-z0-9]{4})(?![a-z0-9_-])/;
  /* a username or a password in the form it was sent in, or '' when the text holds none. S3 fix: the first group of
     the right shape that the alphabet allows, so words of four letters in a message ("Your Salt") are passed over */
  function shaped(t, n){
    var low=String(t||'').toLowerCase(), re=new RegExp((n===8?UN_IN:PW_IN).source,'g'), m, first='', raw='';
    while((m=re.exec(low))){
      var got=m.slice(1).join('');
      if(!first) first=got;
      if(/^0+1?$/.test(got)||!ALPHA.test(got)){ raw=got; break; }
      re.lastIndex=m.index+1;
    }
    raw=raw||first||clean(low);
    return raw.length===n?raw.match(/.{4}/g).join('-'):'';
  }
  function canonPass(t){ return shaped(t,16)||String(t||'').trim(); }
  [[un,8],[pw,16]].forEach(function(f){
    f[0].addEventListener('paste', function(ev){
      if(OWNER) return;
      var cd=ev.clipboardData||window.clipboardData, got=shaped(cd&&cd.getData('text'), f[1]);
      if(!got) return;
      ev.preventDefault();
      f[0].value=got; f[0].removeAttribute('aria-invalid'); f[0].closest('.amb-field').classList.remove('is-error');
      if(f[0]===un) try{ pw.focus(); }catch(e){}
    });
    f[0].addEventListener('input', function(){ f[0].removeAttribute('aria-invalid'); f[0].closest('.amb-field').classList.remove('is-error'); });
  });
  /* a password's eye is Ambient's: a tap turns it, and here it is shut again once the field has been used or left */
  function eyeShut(f){ var eye=f.nextElementSibling; f.type='password'; if(eye) eye.setAttribute('aria-pressed','false'); }
  /* what this phone can say about a value before it is sent: that one of the right length holds a symbol the
     alphabet never uses, which is a typing slip and never a fact about an account. Anything else goes to the site
     and its one answer. The test accounts' zeros, the second's one and the third's two, are their own (the third's is 0000-0002). */
  function unfit(v, n, what){
    var raw=clean(v);
    return raw.length===n&&!/^0+[0-2]?$/.test(raw)&&ALPHA.test(raw)?tw(what==='username'?'door.unfitUn':'door.unfitPw'):'';
  }

  function el(tag,cls,text){ var e=document.createElement(tag); if(cls)e.className=cls; if(text!=null)e.textContent=text; return e; }
  /* NO DRAW ASKS WHETHER THE PAGE IS STILL THERE. A page that has gone runs no script, and jsdom from 30.1.0 keeps
     a closed window's document, so the guard S9 and the S7 merge put on every late draw could never fire (docs/WORKING.md 3) */
  /* ONE MONEY FORM ON THE COUNTER, two places, as the statement's lines print it */
  function rm(n){ return Number(n||0).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  /* D11: units above one, unit at one and under; S13: in the language asked, the reader's by default */
  function unitsOf(q,u,L){ L=L||LANG; return unitsIn(wordIn(L,'unit.one'),wordIn(L,'unit.many'),q,u); }

  /* THE PASSWORD UNWRAPS A KEY, AND THE KEY OPENS EVERYTHING. The same derivation the vault
     uses, PBKDF2-SHA256 x150000 into AES-GCM-256, but over the wrap rather than the content:
     the content key comes out of the wrap, and the monthly bundle, the live document and the
     price list are all sealed under it. The master passphrase holds a second wrap of the same
     key. A mismatch anywhere here is indistinguishable from a wrong password, which is why the
     round trip is tested rather than eyeballed. */
  async function unwrap(pass, w){
    var base=await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    var kek=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b64d(w.salt),iterations:150000,hash:'SHA-256'},
      base, {name:'AES-GCM',length:256}, false, ['decrypt']);
    var raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(w.iv)}, kek, b64d(w.ct));
    /* extractable, because Remember me wraps this key under the device's own key. It is no
       weaker: a script that can reach this key can already decrypt everything it opens. */
    return crypto.subtle.importKey('raw', raw, {name:'AES-GCM'}, true, ['decrypt']);
  }
  async function open(ck, blob){
    var pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(blob.iv)}, ck, b64d(blob.ct));
    return new TextDecoder().decode(pt);
  }
  /* A LIVE STATEMENT IS SEALED ONE OF TWO WAYS (docs/plan-statement-on-read.md). The publish seals it under the account's content key, as
     everything else is. The Desk, which holds no such key, seals it to the account's public key (v 3, stmtSeal, engine/stmt-seal.mjs) and
     the account's private key comes beside it (k), sealed under the content key, so it opens for whoever opens the account and for nobody else */
  var stmtSeal=__STMT_SEAL__;
  /* what every road into the account sends, so the Worker hands the new kind only to a page that opens it: a page loaded before this one, and a
     saved app has no reload, says nothing and is served as it was */
  var CAN={'content-type':'application/json','X-Stmt-Can':'3'};
  async function openLive(ck, v){
    if(!v||v.v!==3) return open(ck, v);
    return stmtSeal.open(JSON.parse(await open(ck, v.k)), v);
  }
  /* S4 4.4: THE PRICE LIST KEEPS THE KEY THAT OPENED IT, unenumerable, so a Place answered "prices moved" can open the
     list that came back with it in the same breath; it goes with the list, so signing out forgets both */
  async function openList(ck, blob){
    var l=JSON.parse(await open(ck, blob));
    if(l&&typeof l==='object') Object.defineProperty(l,'_k',{value:ck});
    return l;
  }
  /* a moment in Kuala Lumpur, in parts: the month is read off the table's mon3, never off en-GB's own short month. S13: each
     in the language asked, the reader's by default */
  function mon3(L){ return wordIn(L||LANG,'mon3').split(' '); }
  function day3(L){ return wordIn(L||LANG,'day3').split(' '); }
  function monthsIn(L){ return wordIn(L||LANG,'months').split(' '); }
  /* the owner's script's, spliced after this on his route alone, which stays English */
  var MON3=mon3('en');
  function klBits(iso){
    var p={};
    new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'2-digit',month:'numeric',year:'numeric',
      hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso)).forEach(function(x){ p[x.type]=x.value; });
    return p;
  }
  function stamp(iso,L){
    try{ var p=klBits(iso); return dmyOf(p,L)+', '+p.hour+':'+p.minute; }catch(e){ return ''; }
  }
  /* EVERY DATE ON THE COUNTER IS DD Mon YYYY, the time in 24 hours after it where there is one, and a
     weekday only in front of a due date (dayName). Five shapes before it, none with a year. */
  function dmyOf(p,L){ return ('0'+p.day).slice(-2)+' '+mon3(L)[+p.month-1]+' '+p.year; }

  /* ---- REMEMBER ME --------------------------------------------------------------------
     The device key lives in this browser and the wrap of the content key lives on the site: one
     without the other opens nothing, and the password is kept nowhere. Every read and write is
     guarded, because a private window throws on the first touch of localStorage. */
  var REM='salt-stmt-remember';
  function remGet(){ try{ var s=localStorage.getItem(REM); return s?JSON.parse(s):null; }catch(e){ return null; } }
  function remSet(v){ try{ localStorage.setItem(REM, JSON.stringify(v)); }catch(e){ /* nothing is remembered, and the page still works */ } }
  function remClear(){ try{ localStorage.removeItem(REM); }catch(e){} }
  /* in slices of 8 KB: a PDF of 10 MB a letter at a time took a second and hundreds of MB on a phone, and a slice too large runs out of stack */
  function b64e(buf){ var a=new Uint8Array(buf), s=[]; for(var i=0;i<a.length;i+=8192) s.push(String.fromCharCode.apply(null,a.subarray(i,i+8192))); return btoa(s.join('')); }
  async function wrapUnder(keyBytes, ck){
    var raw=await crypto.subtle.exportKey('raw', ck);
    var salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
    var base=await crypto.subtle.importKey('raw', keyBytes, 'PBKDF2', false, ['deriveKey']);
    var kek=await crypto.subtle.deriveKey({name:'PBKDF2',salt:salt,iterations:150000,hash:'SHA-256'},
      base, {name:'AES-GCM',length:256}, false, ['encrypt']);
    var ct=await crypto.subtle.encrypt({name:'AES-GCM',iv:iv}, kek, raw);
    return {v:2, salt:b64e(salt), iv:b64e(iv), ct:b64e(ct)};
  }
  async function unwrapUnder(keyBytes, w){
    var base=await crypto.subtle.importKey('raw', keyBytes, 'PBKDF2', false, ['deriveKey']);
    var kek=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b64d(w.salt),iterations:150000,hash:'SHA-256'},
      base, {name:'AES-GCM',length:256}, false, ['decrypt']);
    var raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(w.iv)}, kek, b64d(w.ct));
    /* S3 3.4: extractable, as the password's is, because the link and the code remember the phone by wrapping
       this key under the device's own */
    return crypto.subtle.importKey('raw', raw, {name:'AES-GCM'}, true, ['decrypt']);
  }
  async function remember(u, ck){
    /* a locked phone is kept by its passkey, never by a remembered key, so a lock is never undone by the tick; a lock whose
       passkey the account no longer has is let go first (pkGone), or the phone would ask for a face that opens nothing on every open */
    if(!session||pkLockFor(u)&&!(await pkGone(u))) return;
    try{
      var key=crypto.getRandomValues(new Uint8Array(32));
      var wrap=await wrapUnder(key, ck);
      var r=await fetch('/remember', {method:'POST',
        headers:{'content-type':'application/json','X-Stmt-Session-Token':session}, body:JSON.stringify({wrap:wrap})});
      var j=await r.json();
      /* the review's L5: locked while the site answered (Turn on, tapped meanwhile), so the new key goes as it came */
      if(r.ok&&j.ok&&j.token&&pkLockFor(u)){ fetch('/logout',{method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({token:j.token})}).catch(function(){}); return; }
      if(r.ok&&j.ok&&j.token){
        var was=remGet();
        remSet({t:j.token, k:b64e(key), u:u});
        drawDev();   /* S9 9.9: this device is kept signed in now, and its card says so */
        /* S3 3.8: what this phone remembered before is gone from it, so its wrap goes from the site as well; S3 fix: and,
           for another account, this phone's alerts for it, or a phone handed over kept waking for the account it replaced */
        if(was&&was.t&&was.t!==j.token){
          var ep=null;
          if(was.u!==u){ try{ var sub=await phoneSub(); ep=sub?sub.endpoint:null; }catch(e){} }
          fetch('/logout',{method:'POST', headers:{'content-type':'application/json'},
            body:JSON.stringify({token:was.t, endpoint:ep})}).catch(function(){});
        }
      }
    }catch(e){ /* not remembered; the password still opens it */ }
  }
  /* ---- A PASSKEY (the Worker's half is stmt/passkey.js) ---------------------------
     Signed in, This device saves a passkey in whatever keeps theirs, and the door's Open with a passkey signs them in with
     it. The content key is sealed under two halves: the share the Worker hands back once the passkey's signature checks,
     and either 32 bytes this browser keeps or the secret the passkey returns where its store gives one, which opens it on
     every device the passkey reaches. With neither on this device, the door asks for the password once and files this
     device's wrap after it (pkWait). Log out keeps the passkey; Remove, Sign out everywhere and his own
     Sign out end it. A challenge is fetched before the tap wherever it can be, so the tap calls the passkey at once. */
  var PK='salt-stmt-passkey', PKOK=!!(window.PublicKeyCredential&&navigator.credentials&&navigator.credentials.create&&window.crypto&&crypto.subtle);
  var PKSALT=null, pkCh=null, pkNew=null, pkWait=null;
  function pkGet(){ try{ var s=localStorage.getItem(PK); return s?JSON.parse(s):null; }catch(e){ return null; } }
  function pkSet(v){ try{ localStorage.setItem(PK, JSON.stringify(v)); }catch(e){ /* this device keeps nothing, and the password still opens it */ } }
  function pkClear(){ try{ localStorage.removeItem(PK); }catch(e){} }
  function pkMine(){ var r=pkGet(); return r&&r.u===user&&r.c?r:null; }
  /* A PHONE THAT HOLDS A PASSKEY FOR AN ACCOUNT IS LOCKED. Each open asks for the face or the
     finger (the door's Open with face or fingerprint, which is the passkey's own road), and so does a return after five minutes away (awayDue);
     nothing opens it by itself. The phone's remembered key goes when the passkey comes (pkLocked), here and on the site, so the passkey alone
     opens it then, and remember() keeps nothing for it. The password, a link and a code still sign in. A phone that cannot keep a passkey, or a
     customer who answers Not now, stays as it was. */
  function pkLockAny(){ var r=PKOK?pkGet():null; return r&&r.u&&r.c&&r.t&&r.k?r:null; }
  function pkLockFor(u){ var r=pkLockAny(); return !!r&&!!u&&r.u===u; }
  /* the review's M1: after a sign-in by password, link or code on a locked phone, the account's own passkeys are read (pkPrep); where the one
     this phone holds is no longer among them (removed elsewhere, or Sign out everywhere), the lock is let go, and the phone is remembered and
     offered the lock again as any phone is. Answers whether it let go. */
  var pkJust=null;   /* the account whose passkey this phone has just used (an open, or the wrap after the password once): nothing to read then */
  async function pkGone(u){
    var r=pkLockAny(); if(!r||r.u!==u||pkJust===u) return false;
    var n=await pkPrep();
    if(!n||n.u!==u||!n.has||n.has.indexOf(r.c)>=0) return false;
    var now=pkLockAny(); if(now&&now.c===r.c) pkClear();
    return true;
  }
  async function pkLocked(u){
    var r=remGet(); if(!r||r.u!==u) return;
    remClear();
    if(r.t){ try{ await fetch('/logout',{method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({token:r.t})}); }catch(e){ /* the site lets it run out */ } }
  }
  function b64ue(buf){ return b64e(buf).replace(/[+]/g,'-').replace(/[/]/g,'_').replace(/=+$/,''); }
  function b64ud(t){ var s=String(t||'').replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s+='='; return b64d(s); }
  if(PKOK){ try{ crypto.subtle.digest('SHA-256', new TextEncoder().encode('salt-counter passkey prf v1')).then(function(d){ PKSALT=new Uint8Array(d); }, function(){}); }catch(e){ PKOK=false; } }
  function pkFresh(x){ return !!x&&Date.now()-x.at<240000; }
  async function pkKek(half, share){
    var a=new Uint8Array(half), b=b64ud(share), ikm=new Uint8Array(a.length+b.length); ikm.set(a,0); ikm.set(b,a.length);
    var base=await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey({name:'HKDF', hash:'SHA-256', salt:new Uint8Array(0), info:new TextEncoder().encode('salt-counter passkey v1')},
      base, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
  }
  async function pkSeal(half, share, ck){
    var k=await pkKek(half, share), iv=crypto.getRandomValues(new Uint8Array(12));
    var ct=await crypto.subtle.encrypt({name:'AES-GCM', iv:iv}, k, await crypto.subtle.exportKey('raw', ck));
    return {v:3, iv:b64e(iv), ct:b64e(ct)};
  }
  async function pkUnseal(half, share, w){
    var k=await pkKek(half, share), raw=await crypto.subtle.decrypt({name:'AES-GCM', iv:b64d(w.iv)}, k, b64d(w.ct));
    return crypto.subtle.importKey('raw', raw, {name:'AES-GCM'}, true, ['decrypt']);
  }
  function pkSecret(cred){ try{ var x=cred.getClientExtensionResults(); return x&&x.prf&&x.prf.results&&x.prf.results.first?new Uint8Array(x.prf.results.first):null; }catch(e){ return null; } }
  function pkSigned(cred, extra){
    var r=cred.response;
    return Object.assign({id:cred.id, clientData:b64ue(r.clientDataJSON), authData:b64ue(r.authenticatorData), sig:b64ue(r.signature)}, extra||{});
  }
  function pkAsk(ch, ids){
    return navigator.credentials.get({publicKey:{challenge:b64ud(ch), userVerification:'required', timeout:60000,
      allowCredentials:(ids||[]).map(function(i){ return {type:'public-key', id:b64ud(i)}; }), extensions:{prf:{eval:{first:PKSALT}}}}});
  }
  /* the door's challenge, fetched while the door is on screen */
  async function pkPrime(){
    if(!PKOK||OWNER||session||pkFresh(pkCh)) return pkCh;
    try{
      var r=await fetch('/passkey/challenge',{method:'POST', cache:'no-store', headers:{'content-type':'application/json'}, body:'{}'});
      var j=await r.json();
      if(r.ok&&j.ok&&j.challenge) pkCh={c:j.challenge, at:Date.now()};
    }catch(e){ /* the tap fetches one */ }
    return pkCh;
  }
  /* This device's challenge, with the share a new passkey keeps and the passkeys the account already has */
  async function pkPrep(){
    if(!PKOK||!session||OWNER||view) return null;
    if(pkFresh(pkNew)&&pkNew.u===user) return pkNew;
    var u0=user, x=await api('/passkey/new', {});
    if(!x.body.ok||u0!==user) return null;
    pkNew={u:u0, at:Date.now(), c:x.body.challenge, share:x.body.share, user:x.body.user, has:x.body.has||[]};
    return pkNew;
  }
  var pkGo=document.getElementById('pkGo');
  if(pkGo&&PKOK&&!OWNER){ pkGo.hidden=false; pkGo.addEventListener('click', pkDoor); }
  /* the door of a locked phone says so, names the face or the finger on the passkey's control and gives it the focus; the
     account's username stands in its field, for the password, which still signs in */
  function lockDoor(lk){
    if(!lk||!pkGo||OWNER) return;
    if(!un.value) un.value=lk.u;
    setW(pkGo,'door.lockGo');
    say(tw(ADMIN?'door.lockAdmin':'door.locked'));
    try{ pkGo.focus(); }catch(e){}
  }
  /* a second tap while the first waits for the passkey does nothing: it would take the ticket from the first, which then
     drops the passkey the customer completes, and the browser refuses a second prompt while one is open */
  var pkBusy=false;
  async function pkDoor(){
    if(busy||pkBusy) return;
    pkBusy=true;
    try{ await pkOpen(); } finally{ pkBusy=false; }
  }
  async function pkOpen(){
    var ch=pkFresh(pkCh)?pkCh:await pkPrime(); pkCh=null;
    if(!ch||!PKSALT){ say(tw('x.notSent'),'bad'); return; }
    var mine=++ticket, stale=function(){ return mine!==ticket; }, rec=pkGet(), cred;
    try{ cred=await pkAsk(ch.c, []); }catch(e){ if(!stale()) say(''); pkPrime(); return; }
    if(stale()) return;
    say(tw('x.opening'),'wait');
    var sec=pkSecret(cred), r, body;
    try{
      r=await fetch('/passkey/open',{method:'POST', cache:'no-store', headers:CAN,
        body:JSON.stringify(pkSigned(cred,{challenge:ch.c, t:rec&&rec.c===cred.id?rec.t||null:null, prf:!!sec}))});
      body=await r.json();
    }catch(e){ if(!stale()) say(tw('x.notSent'),'bad'); pkPrime(); return; }
    if(stale()) return;
    if(maintBack(body)){ say(''); pkPrime(); return; }   /* his maintenance switch: the notice stands at the door */
    if(!r.ok||!body||!body.ok){ say(wErr(body,'x.notSent'),'bad'); pkPrime(); return; }
    /* nothing on this device yet: the password once, and this device's wrap is filed after it */
    if(body.once){
      pkWait={id:cred.id, u:body.u, share:body.share, sec:sec};
      un.value=body.u; pw.value=''; say(tw('door.pkOnce'),'wait'); try{ pw.focus(); }catch(e){}
      pkPrime(); return;
    }
    var ck=null, b;
    if(sec&&body.prfWrap){ try{ ck=await pkUnseal(sec, body.share, body.prfWrap); }catch(e){ ck=null; } }
    if(!ck&&body.wrap&&rec&&rec.k){ try{ ck=await pkUnseal(b64d(rec.k), body.share, body.wrap); }catch(e){ ck=null; } }
    try{ if(!ck) throw 0; b=JSON.parse(await open(ck, body.env)); }
    catch(e){ if(!stale()) say(tw('e.pkNot'),'bad'); pkPrime(); return; }
    if(stale()) return;
    var x=await openBeside(body, ck, b);
    if(stale()) return;
    pkJust=body.u;
    enter(body.u, body, b, x, ck, awayLocked||!!(outSheet&&!outSheet.hidden));   /* back where they were, after a lock or a lapse */
    /* the first device whose passkey gives a secret files the passkey's roaming wrap */
    if(sec&&!body.prfWrap){ pkSeal(sec, body.share, ck).then(function(w){ return api('/passkey/wrap',{id:cred.id, prfWrap:w}); }).catch(function(){}); }
    if(!(await follow(stale))) return;
    askPush();
  }
  /* after the password once: this device's wrap under the passkey the door just checked */
  async function pkAttach(u, ck){
    var w=pkWait; pkWait=null;
    if(!w||w.u!==u||!session||!ck) return;
    try{
      var half=crypto.getRandomValues(new Uint8Array(32)), body={id:w.id, wrap:await pkSeal(half, w.share, ck)};
      if(w.sec) body.prfWrap=await pkSeal(w.sec, w.share, ck);
      var x=await api('/passkey/wrap', body);
      if(x.body.ok&&x.body.t){ pkSet({u:u, c:w.id, t:x.body.t, k:b64e(half)}); pkJust=u; await pkLocked(u); devSaid={t:tw('dev.pkLinked'),bad:false}; drawDev(); }
    }catch(e){ /* the passkey still opens every device it reached; this one asks for the password once again */ }
  }
  /* This device: save a passkey, or use the one the account has on this device too */
  /* answers whether the passkey was saved, so the lock's Sheet can say so; a saved one locks this phone (pkLocked) */
  async function pkSave(btn, reuse){
    var n=await pkPrep(); pkNew=null;
    if(!n||!PKSALT||!curCk){ devSaid={t:tw('dev.pkNotSaved'),bad:true}; drawDev(); return false; }
    btn.disabled=true; devSet(btn,tw('dev.pkWaiting'));
    var cred, half=crypto.getRandomValues(new Uint8Array(32)), saved=false;
    try{
      if(reuse){
        cred=await pkAsk(n.c, n.has);
        var sec=pkSecret(cred), x=await api('/passkey/link', pkSigned(cred,{challenge:n.c}));
        if(!x.body.ok) throw x.body;
        var body={id:cred.id, wrap:await pkSeal(half, x.body.share, curCk)};
        if(sec&&!x.body.roams) body.prfWrap=await pkSeal(sec, x.body.share, curCk);
        var y=await api('/passkey/wrap', body);
        if(!y.body.ok||!y.body.t) throw y.body;
        pkSet({u:user, c:cred.id, t:y.body.t, k:b64e(half)}); saved=true;
        await pkLocked(user);
        devSaid={t:tw('dev.pkLinked'),bad:false};
      }else{
        cred=await navigator.credentials.create({publicKey:{rp:{name:tw('pk.rp')}, user:{id:b64ud(n.user), name:user, displayName:user},
          challenge:b64ud(n.c), pubKeyCredParams:[{type:'public-key', alg:-7},{type:'public-key', alg:-8},{type:'public-key', alg:-257}],
          authenticatorSelection:{residentKey:'required', requireResidentKey:true, userVerification:'required'}, attestation:'none', timeout:60000,
          extensions:{prf:{eval:{first:PKSALT}}}}});
        var r=cred.response, spki=r.getPublicKey?r.getPublicKey():null, ad=r.getAuthenticatorData?r.getAuthenticatorData():null;
        if(!spki||!ad) throw 0;
        var sec2=pkSecret(cred), sb={challenge:n.c, id:cred.id, clientData:b64ue(r.clientDataJSON), authData:b64ue(ad), spki:b64e(spki),
          alg:r.getPublicKeyAlgorithm?r.getPublicKeyAlgorithm():null, wrap:await pkSeal(half, n.share, curCk)};
        if(sec2) sb.prfWrap=await pkSeal(sec2, n.share, curCk);
        var z=await api('/passkey/save', sb);
        if(!z.body.ok||!z.body.t) throw z.body;
        pkSet({u:user, c:cred.id, t:z.body.t, k:b64e(half)}); saved=true;
        await pkLocked(user);
        devSaid={t:tw('dev.pkSaved'),bad:false};
      }
    }catch(e){ devSaid={t:e&&(e.code||e.said)?wErr(e,'dev.pkNotSaved'):tw('dev.pkNotSaved'),bad:true}; }
    drawDev();
    return saved;
  }
  /* This device's passkey removed from the account; the store keeps its copy, which then opens nothing */
  async function pkRemove(){
    var m=pkMine(); if(!m) return;
    var x=await api('/passkey/remove',{id:m.c});
    if(x.body.ok){ pkClear(); devSaid={t:tw('dev.pkRemoved'),bad:false}; }
    else devSaid={t:wErr(x.body,'x.notSent'),bad:true};
    drawDev();
  }
  /* AFTER A SIGN-IN BY PASSWORD, LINK OR CODE, A PHONE THAT CAN KEEP A PASSKEY IS OFFERED THE
     LOCK, in one Sheet. Turn on saves a passkey (or uses the account's own on this phone, where it has one; where that finds none, the next tap
     saves a new one) and the phone is locked from then on; Not now leaves it as it was, and the offer comes again at the next such sign-in. Never
     on a remembered phone's open or a passkey's. The challenge is fetched before the Sheet shows, so the tap calls the passkey at once (a browser
     asks it inside the tap). What comes after runs once it is answered, whichever way: his door goes on to /all then. */
  var faceBox=null;
  function faceClose(){ var b=faceBox; if(!b) return; faceBox=null; sheetDown(b); if(b.parentNode) b.parentNode.removeChild(b); bkDrop('face'); behind(); }
  async function faceOffer(after){
    var then=function(){ var f=after; after=null; if(f) f(); };
    if(!PKOK||!PKSALT||!session||OWNER||view||faceBox){ then(); return; }
    if(pkLockFor(user)&&!(await pkGone(user))){ then(); return; }
    var u0=user, n=await pkPrep();
    if(!n||u0!==user||!session||pkLockFor(user)||faceBox){ then(); return; }
    var use=n.has.length>0, box=sheetNode('faceSheet','facesheet','faceT');
    var head=el('div','amb-sheet__head'), body=el('div','amb-sheet__body'), foot=el('div','amb-sheet__foot');
    var h=el('h2','amb-sheet__title',tw('lock.h')); h.id='faceT'; head.appendChild(h);
    var x=el('button','amb-circle'); x.type='button'; x.id='faceX'; x.setAttribute('aria-label',tw('x.close')); x.appendChild(ambIcon('close')); head.appendChild(x);
    body.appendChild(el('p',null,tw('lock.p')));
    var said=el('p','msg'); said.id='faceSay'; said.setAttribute('role','status'); body.appendChild(said);
    var yes=el('button','amb-pill amb-pill--block',tw('lock.on')); yes.type='button'; yes.id='faceGo';
    var no=el('button','amb-pill amb-pill--block amb-pill--quiet',tw('lock.later')); no.type='button'; no.id='faceNo';
    foot.appendChild(yes); foot.appendChild(no);
    box.appendChild(head); box.appendChild(body); box.appendChild(foot);
    var shut=function(){ if(faceBox!==box) return; faceClose(); then(); };
    x.addEventListener('click',shut); no.addEventListener('click',shut);
    yes.addEventListener('click',async function(){
      if(yes.disabled) return;
      said.textContent=''; said.className='msg';
      var saved=await pkSave(yes, use);
      if(faceBox!==box) return;
      if(saved){ shut(); return; }
      use=false;
      yes.disabled=false; yes.textContent=tw('dev.pkNew');
      said.textContent=tw('lock.fail'); said.className='msg bad';
      pkPrep();   /* a fresh challenge, so the next tap calls the passkey at once */
    });
    faceBox=box;
    sheetShow(box,shut); bkOpen('face',shut); behind();
    try{ yes.focus(); }catch(e){}
  }
  /* ---- OPTIONAL INSTALL GUIDE (S3 3.10) -----------------------------------------------------------------------
     Browser access is the default. The guide lives under This device and keeps the one-use hand-over for iPhone
     installs whose Home Screen app has separate storage. */
  var keepCardEl=document.getElementById('keepCard'), keepCode=document.getElementById('keepCode'),
      keepCopy=document.getElementById('keepCopy'), keepMsg=document.getElementById('keepMsg');
  var keepTok='', keepN=0, keepMinted=[], keepMinting=false;   /* S3 fix: every key this page minted, for Log out to burn */
  /* S3 3.12: WHERE THE BROWSER OFFERS AN INSTALL, ONE BUTTON TAKES IT (beforeinstallprompt; the app it installs
     shares this browser's storage, so it opens signed in). Where it does not, Samsung Internet's own steps are drawn,
     and a computer's Chrome or Edge is pointed at the install mark in its address bar; nothing says phone there. A
     browser that can keep no app (Firefox on a computer, an app's own browser, any that offers no install) is told
     which browsers can. */
  var bip=null, keepDone=false;   /* Installed from this browser, which remains usable after the install. */
  var SAMSUNG=/SamsungBrowser/.test(UA), ANDROID=/Android/.test(UA), DESKTOP=!IOS&&!/Mobi|Android/.test(UA), CHROMIUM=/Chrome[/]|Chromium|Edg[/]/.test(UA);
  function keepOffer(){ return !!session&&!OWNER&&!view&&!STANDALONE; }
  function keepMode(){
    if(!keepOffer()) return '';
    if(INAPP) return 'none';
    /* Edge and Firefox on Android name their own menu's line, and Safari on a Mac adds to the Dock (the device engine's way) */
    var w=DEVICE.installWay(DEVD);
    return IOS?'ios':keepDone?'done':bip?'install':SAMSUNG?'samsung':w==='droidEdge'?'edge':w==='droidFirefox'?'fox':w==='macSafari'?'mac':(DESKTOP&&CHROMIUM)?'desk':ANDROID?'droid':'none';
  }
  /* THE WORKER IS REGISTERED ON OPENING, not only at Turn on. Samsung Internet's install mark
     and Chrome's Install appear only for a page with a worker that handles fetch; it asks nothing, caches nothing and is the one Turn on uses.
     Only where the phone holds no worker yet: a visitor's sign-in never re-points the kept account's worker (its banner taps carry its u).
     Samsung Internet looks for the worker once, as the page finishes loading (else it offers only a shortcut), so
     it is registered at the door too, before any sign-in, with no u; Turn on registers it again with the account's own */
  var keepSwDone=false;
  function keepSw(){
    if(keepSwDone||OWNER||!('serviceWorker' in navigator)) return;   /* the owner's own page registers its own; a browser with no workers skips it */
    keepSwDone=true;
    var sw=navigator.serviceWorker;
    try{ Promise.resolve(sw.getRegistration?sw.getRegistration():null).then(function(r){ if(!r) return sw.register('/sw.js'); }).catch(function(){}); }catch(e){}
  }
  keepSw();
  function drawKeep(){
    if(!keepCardEl) return;
    var mode=keepMode();
    keepCardEl.hidden=!mode;
    if(!mode) return;
    var k=mode==='ios'?'':mode==='none'?'None':mode==='done'?'Done':'App';
    setW(document.getElementById('keepHead'),'keep.h'+k);
    setW(document.getElementById('keepLead'),'keep.lead'+k);
    document.getElementById('keepIos').hidden=mode!=='ios';
    document.getElementById('keepInstall').hidden=mode!=='install';
    document.getElementById('keepSam').hidden=mode!=='samsung';
    document.getElementById('keepDesk').hidden=mode!=='desk';
    document.getElementById('keepDroid').hidden=mode!=='droid';
    document.getElementById('keepEdge').hidden=mode!=='edge';
    document.getElementById('keepFox').hidden=mode!=='fox';
    document.getElementById('keepMac').hidden=mode!=='mac';
    if(mode==='ios'&&!keepTok&&!keepMinting) mintKeep();
  }
  window.addEventListener('beforeinstallprompt', function(ev){ ev.preventDefault(); bip=ev; drawKeep(); drawDevice(); });
  window.addEventListener('appinstalled', function(){ bip=null; keepDone=true; drawKeep(); drawDevice(); });
  /* A CODE TO PASS ON IS COPIED BY A TAP ON IT (27 Dec 2026, his "the one time code tap to copy"): shown four and four, copied as its eight
     symbols alone by Ambient's own copy part, which says so; with no code drawn there is nothing to copy. It answers the code as copied */
  function codeShow(inp,code){
    var c=String(code||'').toUpperCase().replace('-','');
    inp.value=c?c.slice(0,4)+' '+c.slice(4):'';
    if(c){ inp.setAttribute('data-amb-label',tw('code.name')); inp.setAttribute('data-amb-copy',c); } else inp.removeAttribute('data-amb-copy');
    return c;
  }
  function ksay(t,cls){ keepMsg.textContent=t||''; keepMsg.className='msg'+(cls?' '+cls:''); }
  async function mintKeep(){
    if(!curCk) return;
    var n=++keepN;
    keepMinting=true;
    keepCopy.disabled=true; codeShow(keepCode,''); ksay(tw('keep.making'),'wait');
    try{
      var tok=b64e(crypto.getRandomValues(new Uint8Array(24))).replace(/[+]/g,'-').replace(/[/]/g,'_').replace(/=+$/,'');
      var wrap=await wrapUnder(new TextEncoder().encode(tok), curCk);
      var r=await api('/handover',{token:tok, wrap:wrap});
      if(n!==keepN||keepCardEl.hidden) return;
      if(r.status===503){ ksay(tw('keep.off'),'bad'); return; }
      if(!r.body.ok||!r.body.code){ ksay(r.status===401?wErr(r.body):tw('code.notMade'),'bad'); return; }
      keepTok=r.body.token||tok; keepMinted=keepMinted.concat(keepTok).slice(-10);
      codeShow(keepCode,r.body.code);
      keepCopy.disabled=false; ksay('');
    }catch(e){ if(n===keepN) ksay(tw('code.notMade'),'bad'); }
    finally{ if(n===keepN) keepMinting=false; }
  }
  /* signing out forgets the code drawn (a copy already made still works in the app for its fifteen minutes) */
  function keepReset(){
    if(!keepCardEl) return;
    keepN++; keepMinting=false; keepTok=''; codeShow(keepCode,''); keepCopy.disabled=true; ksay('');
    keepCardEl.hidden=true;
  }
  /* the browser's own question, asked inside the tap; it can be asked once, so the event is spent here */
  function keepInstallGo(){
    if(!bip) return;
    var e=bip; bip=null;
    try{ e.prompt(); }catch(x){ drawKeep(); drawDevice(); return; }
    Promise.resolve(e.userChoice).then(function(c){ if(c&&c.outcome==='accepted') keepDone=true; drawKeep(); drawDevice(); }, function(){ drawKeep(); drawDevice(); });
  }
  if(keepCardEl){
    document.getElementById('keepInstall').addEventListener('click', keepInstallGo);
    keepCopy.addEventListener('click', function(){
      if(!keepTok) return;
      /* the tap's first act, before anything that waits: Safari allows a copy only inside the tap itself */
      var done=null;
      try{ done=navigator.clipboard.writeText(keepTok); }catch(e){ done=Promise.reject(e); }
      try{ history.replaceState(history.state,'','/app#'+keepTok); }catch(e){}
      Promise.resolve(done).then(function(){ ksay(tw('keep.copied')); },
        function(){ ksay(tw('keep.copyFail'),'bad'); });
    });
  }

  /* ---- THIS DEVICE'S OTHER DEVICES (S9 9.9, his D2), drawn into #devSlot of Account's This device (S7 7.3) ----------
     The account's phones and computers (POST /devices on the session, this phone's own remembered token saying which is
     this one), named in the site's words and never an address; Sign out other devices, on a second tap, sparing this one
     and its alerts; and Sign in another device, whose Sheet mints the hand-over (POST /handover) as it opens, so Copy the
     code is a tap of its own. Every answer is on the line under the controls. Notifications are drawDevice's row, above.
     His read-only view has none of it: those are not his devices. */
  var devSlot=document.getElementById('devSlot'), devN=0, devSaid={t:'',bad:false};
  /* This device is one list. Its rows are put in kinds: the settings ('own', drawDevice) and the devices and ways in
     ('slot', drawDev); each kind is drawn again alone, in its place, and Sign out stays the last row */
  function devPut(kind,rows){
    var ul=document.getElementById('devRows'); if(!ul) return;
    [].slice.call(ul.children).forEach(function(x){ if(x.getAttribute('data-dev')===kind) x.remove(); });
    var out=ul.querySelector(':scope > .devout'), first=[].filter.call(ul.children,function(x){ return x.getAttribute('data-dev')==='slot'; })[0];
    var before=kind==='own'?(first||out):out;
    rows.forEach(function(r){ r.setAttribute('data-dev',kind); ul.insertBefore(r,before); });
  }
  var devSheetEl=document.getElementById('devSheet'), devCode=document.getElementById('devCode'),
      devCopy=document.getElementById('devCopy'), devMsg=document.getElementById('devMsg'), devQr=document.getElementById('devQr'), devHo='', devM=0;
  /* a device's line: its name, This one beside it, and how it is signed in under it (devRow is drawDevice's) */
  function devLine(label, value, flag){
    /* a device is a row of the system's settings: its name (and This one beside it), how it is signed in under it */
    var li=el('li'), r=el('div','amb-setting'), nm=el('span','amb-setting__name',label);
    if(value){ nm.appendChild(document.createTextNode(' ')); nm.appendChild(value); }
    if(flag) nm.appendChild(el('span','obill__sub',flag));
    r.appendChild(nm); li.appendChild(r);
    return li;
  }
  function devDay(iso,L){ try{ var p=klBits(iso), q=klBits(new Date().toISOString()); return p.day===q.day&&p.month===q.month&&p.year===q.year?p.hour+':'+p.minute:dmyOf(p,L); }catch(e){ return ''; } }
  /* S13 13.4: a device as the site filed it ("Android phone, Chrome", deviceOf), its kind in the reader's words; a maker's
     and a browser's own names (iPhone, Mac, Chrome) are names, and a name this does not know is shown as filed */
  function devName(l){
    var s=String(l||''), m=/^(Android|Windows|Linux) (phone|tablet|computer)(, .+)?$/.exec(s), a=/^A (phone|computer)(, .+)?$/.exec(s);
    return m?tw('dname.'+m[2],{os:m[1]})+(m[3]||''):a?tw(a[1]==='phone'?'dname.aPhone':'dname.aComputer')+(a[2]||''):s;
  }
  /* This device's three buttons are rows of its list, the name at the left and no
     pill, as his page's are; each keeps its request, and a word changed while it is held goes to the row's label, never over it */
  function devQuiet(t){ var li=el('li'), b=el('button','amb-action'); b.type='button'; b.appendChild(el('span','amb-action__label',t)); li.appendChild(b); li.button=b; return li; }
  function devSet(b,t){ var l=(b.button||b).querySelector('.amb-action__label'); (l||b).textContent=t; }
  async function drawDev(){
    if(!devSlot) return;
    if(!session||view||OWNER){ devN++; devSlot.textContent=''; devPut('slot',[]); return; }
    var n=++devN, rec=remGet(), tok=rec&&rec.u===user?rec.t||null:null, r={status:0, body:{ok:false, error:tw('x.notSent')}};
    /* a read in the background, so a lapse it meets is left to the next thing they tap, which reopens the session (api) */
    try{
      var pm=pkMine(), x=await fetch('/devices',{method:'POST', cache:'no-store', headers:{'content-type':'application/json','X-Stmt-Session-Token':session},
        body:JSON.stringify({token:tok, passkey:pm?pm.c:null})});
      var j=null; try{ j=await x.json(); }catch(e){ j=null; }
      r={status:x.status, body:j||{ok:false}};
    }catch(e){ /* not sent: the card says so */ }
    if(n!==devN||!session) return;
    /* the list is drawn afresh: a control in it that holds focus (Sign in another device, as its Sheet closes) is given it again */
    var held=document.activeElement&&document.getElementById('devRows').contains(document.activeElement)?document.activeElement.getAttribute('data-back')||'':'';
    devSlot.textContent='';
    var list=[];
    var devs=(r.body&&r.body.devices)||[], others=devs.filter(function(d){ return !d.here; }).length;
    devs.forEach(function(d){
      list.push(devLine(devName(d.label)||tw('dev.aDevice'), d.here?chipEl('verdigris',tw('dev.thisOne')):null,
        d.passkey?tw('dev.pkKept',{a:Dd(devDay,d.at), b:Dd(devDay,d.last)}):d.kept?tw('dev.kept',{a:Dd(devDay,d.at), b:Dd(devDay,d.last)}):tw('dev.visit',{a:Dd(devDay,d.at)})));
    });
    if(!r.body.ok) list.push(devLine(tw('dev.yours'), null, r.status===401?tw('dev.signinSee'):tw('dev.unread')));
    var acts=list, note=el('p','msg devnote'+(devSaid.bad?' bad':''),devSaid.t); note.setAttribute('role','status');
    var another=devQuiet(tw('dev.another')), anb=another.button; anb.setAttribute('data-back','dev:another'); anb.addEventListener('click', function(){ openDevSheet(anb); });
    acts.push(another);
    if(others){
      var so=devQuiet(tw('dev.outOthers')), armed=null;
      so.button.addEventListener('click', async function(){
        if(!armed){ devSet(so,tw('dev.outAgain')); armed=setTimeout(function(){ armed=null; devSet(so,tw('dev.outOthers')); }, 4000); return; }
        clearTimeout(armed); armed=null; so.button.disabled=true; devSet(so,tw('dev.outGoing'));
        var s2=null; try{ s2=await phoneSub(); }catch(e){}
        var rr=remGet(), pm2=pkMine(), x=await api('/devices/signout',{token:rr&&rr.u===user?rr.t||null:null, passkey:pm2?pm2.c:null, endpoint:s2?s2.endpoint:null});
        devSaid=x.body.ok?{t:x.body.devices?tw(x.body.devices===1?'dev.outOne':'dev.outMany',{n:x.body.devices}):tw('dev.outNone'),bad:false}
          :{t:wErr(x.body,'x.notSent'),bad:true};
        drawDev();
      });
      acts.push(so);
    }
    /* Step 6: this device's passkey, removed on a second tap; or one saved, or the account's used here too */
    if(PKOK){
      var pmine=pkMine();
      if(pmine){
        var pr=devQuiet(tw('dev.pkRemove')), parmed=null;
        pr.button.addEventListener('click', function(){
          if(!parmed){ devSet(pr,tw('dev.pkAgain')); parmed=setTimeout(function(){ parmed=null; devSet(pr,tw('dev.pkRemove')); }, 4000); return; }
          clearTimeout(parmed); parmed=null; pr.button.disabled=true; pkRemove();
        });
        acts.push(pr);
      }else{
        var pn=await pkPrep();
        if(n!==devN||!session) return;
        var has=!!pn&&pn.has.length>0;
        if(has){ var pu=devQuiet(tw('dev.pkUse')); pu.button.addEventListener('click', function(){ pkSave(pu.button, true); }); acts.push(pu); }
        var ps=devQuiet(tw(has?'dev.pkNew':'dev.pkSave')); ps.button.setAttribute('data-act','account.passkey'); ps.button.addEventListener('click', function(){ pkSave(ps.button, false); }); acts.push(ps);
      }
    }
    devPut('slot',acts); devSlot.appendChild(note);
    if(held&&(!document.activeElement||document.activeElement===document.body)) focusBack(null,backFind(held));
    devSaid={t:'',bad:false};
  }
  function chipEl(tone, t){ return el('span','amb-chip'+(tone==='verdigris'?' amb-chip--pos':''),t); }
  function dsay(t,cls){ devMsg.textContent=t||''; devMsg.className='msg'+(cls?' '+cls:''); }
  async function mintDev(){
    var n=++devM;
    devCopy.disabled=true; devHo=codeShow(devCode,''); devQr.hidden=true; dsay(tw('dev.making'),'wait');
    try{
      var tok=b64e(crypto.getRandomValues(new Uint8Array(24))).replace(/[+]/g,'-').replace(/[/]/g,'_').replace(/=+$/,'');
      var wrap=await wrapUnder(new TextEncoder().encode(tok), curCk);
      var r=await api('/handover',{token:tok, wrap:wrap});
      if(n!==devM||devSheetEl.hidden) return;
      if(r.status===503){ dsay(tw('dev.off'),'bad'); return; }
      if(!r.body.ok||!r.body.code){ dsay(r.status===401?wErr(r.body):tw('code.notMade'),'bad'); return; }
      keepMinted=keepMinted.concat(r.body.token||tok).slice(-10);
      devHo=codeShow(devCode,r.body.code);
      if(r.body.qr){ document.getElementById('devQrImg').src=r.body.qr; devQr.hidden=false; }
      devCopy.disabled=false; dsay('');
    }catch(e){ if(n===devM) dsay(tw('code.notMade'),'bad'); }
  }
  var devFrom=null;
  function openDevSheet(from){
    if(!devSheetEl||!curCk) return;
    devFrom=from; sheetUp(devSheetEl); behind(); bkOpen('dev',closeDevSheet);
    try{ devSheetEl.focus(); }catch(e){}
    mintDev();
  }
  function closeDevSheet(){
    if(!devSheetEl||devSheetEl.hidden) return;
    sheetDown(devSheetEl); behind(); bkDrop('dev'); devM++; devHo=codeShow(devCode,''); devCopy.disabled=true; dsay('');
    focusBack(devFrom,backFind('dev:another'));
    drawDev();   /* S9 fix: the device the code signed in is on the list as the Sheet closes */
  }
  if(devSheetEl){
    document.getElementById('devX').addEventListener('click', closeDevSheet);
    sheetWire(devSheetEl,function(){ closeDevSheet(); });
    document.addEventListener('keydown', function(ev){ if(ev.key==='Escape') closeDevSheet(); });
    devCopy.addEventListener('click', function(){
      if(!devHo) return;
      /* the tap's first act, before anything that waits: Safari allows a copy only inside the tap itself */
      var done=null;
      try{ done=navigator.clipboard.writeText(devHo); }catch(e){ done=Promise.reject(e); }
      Promise.resolve(done).then(function(){ dsay(tw('dev.copied')); },
        function(){ dsay(tw('dev.copyFail'),'bad'); });
    });
  }

  /* ---- ONE STEP TO FINISH: THE SAVED APP TAKES THE SIGN-IN ACROSS (S3 3.11, his D2) -------------------------
     /app is where the saved app starts, with storage of its own. A remembered phone opens as ever; otherwise the key
     Safari copied comes by Paste (or in the address, where iOS kept it), or the eight symbols are typed, and
     POST /handover/open answers what a sign-in link answers, the content key wrapped under the key. On success the
     app is remembered, with the same split key as everywhere else, so this is done once. */
  var APP=location.pathname==='/app';
  var codeBox=document.getElementById('codeBox'), codeIn=document.getElementById('codeIn'), codeMsg=document.getElementById('codeMsg');
  var TOK_RE=/^[A-Za-z0-9_-]{20,64}$/, codeIos=false;
  function csay(t,cls){ if(codeMsg){ codeMsg.textContent=t||''; codeMsg.className='msg'+(cls?' '+cls:''); } }
  function showCode(fromDoor){
    if(!codeBox) return;
    gate.hidden=true; if(opening) opening.hidden=true; codeBox.hidden=false;
    /* the words fit the road: the saved iPhone app is told the true way to get a code; a browser is not told about Safari */
    var ios=codeIos=IOS&&!fromDoor;
    setW(document.getElementById('codeH'),ios?'code.h':'code.hDoor');
    setW(document.getElementById('codeLead'),ios?'code.lead':'code.leadDoor');
    setW(document.getElementById('codeHint'),ios?'code.hint':'code.hintDoor');
    document.getElementById('codeHelp').hidden=!ios;
    csay('');
  }
  async function openHandover(what){
    var mine=++ticket, stale=function(){ return mine!==ticket; };
    var paste=document.getElementById('codePaste');
    busy=true; paste.disabled=true; codeIn.readOnly=true; csay(tw('x.opening'),'wait');
    var r, body;
    var undo=function(){ if(!stale()){ busy=false; paste.disabled=false; codeIn.readOnly=false; } };
    try{
      r=await fetch('/handover/open', {method:'POST', headers:CAN, body:JSON.stringify(what)});
      body=await r.json();
    }catch(e){ if(stale()) return false; undo(); csay(tw('code.dropped'),'bad'); return false; }
    if(stale()) return false;
    undo();
    if(maintBack(body)){ csay(wErr(body),'bad'); return false; }   /* his maintenance switch: the code screen says it in its own line, the door beside it carries the notice */
    if(!r.ok||!body.ok){
      csay(r.status===429||r.status===503?wErr(body,'x.later'):tw('code.nothing'),'bad');
      if(what.code){ codeIn.setAttribute('aria-invalid','true'); }
      return false;
    }
    var ck, b;
    try{ ck=await unwrapUnder(new TextEncoder().encode(body.token||what.token||''), body.wrap); b=JSON.parse(await open(ck, body.env)); }
    catch(e){ if(!stale()) csay(tw('code.nothing'),'bad'); return false; }
    if(stale()) return false;
    var x=await openBeside(body, ck, b);
    if(stale()) return false;
    try{ if(location.hash) history.replaceState(history.state,'','/app'); }catch(e){}
    var keep=await askReplace(document.getElementById('codePaste'), body.u);   /* S3 3.8 */
    if(stale()) return false;
    csay(''); codeBox.hidden=true; codeIn.value='';
    enter(body.u, body, b, x, ck, true);
    if(!(await follow(stale))) return true;
    if(keep) await remember(body.u, ck);
    await faceOffer();   /* and the lock is offered */
    askPush();
    return true;
  }
  /* a code as the site takes it, xxxx-xxxx, or '' */
  function codeOf(t){ var raw=clean(t); return raw.length===8?raw.slice(0,4)+'-'+raw.slice(4):''; }
  /* an app's own browser keeps nothing once it closes: a key in its address is not spent there */
  if(codeBox){
    /* S3 fix: in the signed-out Sheet the code screen takes the form's place there, and the draft is kept */
    document.getElementById('toCode').addEventListener('click', function(){
      if(outSheet&&!outSheet.hidden){ codeHome=codeHome||{p:codeBox.parentNode, n:codeBox.nextSibling}; document.getElementById('outForm').appendChild(codeBox); doorBox.hidden=true; }
      showCode(true); try{ codeIn.focus(); }catch(e){}
    });
    document.getElementById('codeDoor').addEventListener('click', function(){
      codeBox.hidden=true;
      if(outSheet&&outSheet.contains(codeBox)) doorBox.hidden=false; else gate.hidden=false;
      try{ (un.value?pw:un).focus(); }catch(e){}
    });
    codeIn.addEventListener('input', function(){
      var v=codeIn.value.trim();
      codeIn.removeAttribute('aria-invalid');
      /* a key pasted into the field is a key, and goes as one */
      if(TOK_RE.test(v)){ codeIn.value=''; openHandover({token:v}); return; }
      var raw=clean(v).slice(0,8).toUpperCase();
      codeIn.value=raw.length>4?raw.slice(0,4)+' '+raw.slice(4):raw;
      if(raw.length<8) { csay(''); return; }
      if(ALPHA.test(raw.toLowerCase())){ codeIn.setAttribute('aria-invalid','true'); csay(tw('code.unfit'),'bad'); return; }
      openHandover({code:codeOf(raw)});
    });
    document.getElementById('codePaste').addEventListener('click', async function(){
      var t='';
      try{ t=String(await navigator.clipboard.readText()||'').trim(); }
      catch(e){ csay(tw('code.pasteFail'),'bad'); try{ codeIn.focus(); }catch(e2){} return; }
      if(TOK_RE.test(t)){ openHandover({token:t}); return; }
      var c=codeOf(t);
      if(c&&!ALPHA.test(clean(c))){ codeIn.value=c.toUpperCase().replace('-',' '); openHandover({code:c}); return; }
      /* S3 fix: Safari is named only on the saved iPhone app's screen */
      csay(tw(codeIos?'code.noClip':'code.noClipDoor'),'bad');
    });
  }

  /* ---- REPLACE ANOTHER ACCOUNT ON THIS PHONE? (S3 3.8) ------------------------------------------------
     Keeping a second account would overwrite the one this phone remembers, so it is asked, beside the control
     that was tapped, before anything is kept: Replace keeps the new one and forgets the old; Keep leaves the old
     one remembered and opens the new one for this visit only. Nothing is asked when nothing else is kept. */
  function askReplace(anchor, u){
    var was=remGet();
    if(OWNER||!was||!was.u||was.u===u) return Promise.resolve(true);
    var box=document.getElementById('askRep'), yes=document.getElementById('askYes'), no=document.getElementById('askNo'),
        t=document.getElementById('askRepT');
    setW(t,u?'rep.ask':'rep.askAcct',{was:'<span class="mono">'+esch(was.u)+'</span>', u:'<span class="mono">'+esch(u)+'</span>'});
    setW(no,'rep.keep',{u:'<span class="nocase">'+esch(was.u)+'</span>'});
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
    anchor.hidden=true; box.hidden=false;
    try{ yes.focus(); }catch(e){}
    return new Promise(function(done){
      var pick=function(v){ return function(){ yes.onclick=null; no.onclick=null; box.hidden=true; anchor.hidden=false; done(v); }; };
      yes.onclick=pick(true); no.onclick=pick(false);
    });
  }

  function lock(){
    ticket++; busy=false; go.disabled=false; maintSet(false);
    if(poll){ clearInterval(poll); poll=null; }
    liveStop();   /* Speed Wave 2 L2: Log out closes the socket */
    picShut(true);   /* chat step 4: a photo seen large shuts with the rest */
    voiceStop(false); voiceHush();   /* chat step 5: a recording stops with the account, nothing kept, and a note playing stops */
    thClose(); thPut(null); thOut=[]; thSig=''; thWhy='';
    bundle=null; session=''; view=false; act=false; actWant=false; prices=null; orders=[]; pools=[]; claims=[]; ordersFailed=false; draft={}; seenMem=null; assoc=false; admin=0; adminTried=false; adminNote=''; adminName=''; card=null; cardMonth=null;
    hold=false; hidePrices=false; locked=false; payDue=null; liveAt='';
    parkMonths(); out.textContent=''; at=0; devNote=''; drawDevice();
    mfil.textContent=''; mfil.hidden=true; AMF.pick=null; mfnote.textContent='';
    pPrices.textContent=''; spl().textContent=''; drawHome();
    counterHours=null; hoursError=false; todayDraw(); oTabsPaint();   /* the head forgets the last account's state and counts */
    tabs.hidden=true; barw.hidden=true; lapse.hidden=true; if(linkBox) linkBox.hidden=true;
    curCk=null; closeSignedOut(true); if(opening) opening.hidden=true;
    keepReset(); closePay(true); if(codeBox) codeBox.hidden=true;
    closeDevSheet(); fsClose(); ynShut(true); devN++; if(devSlot) devSlot.textContent=''; devPut('slot',[]);
    if(THEME&&!OWNER) THEME.leave();   /* the colours stay for the door, and no longer say whose they were */
    faceClose(); pkNew=null; pkJust=null; if(!OWNER) pkPrime();   /* Step 6: the door is on screen again */
    /* S3 fix: a key the Keep Sheet wrote into the address leaves it with the account */
    try{ if(location.hash) history.replaceState(history.state,'',location.pathname); }catch(e){}
    var ask=document.getElementById('askRep'); if(ask&&!ask.hidden){ ask.hidden=true; document.getElementById('askNo').click(); }
    /* the owner goes back to his list, never to a password field he has no password for */
    if(OWNER){ roster.hidden=false; gate.hidden=true; if(whoacct) whoacct.textContent=''; }
    else gate.hidden=false;
    placeShow('home');
    pw.value=''; eyeShut(pw);
    if(cd) cd.textContent='';
    say(tw(OWNER?'lock.owner':'lock.out'));
    try{ (OWNER?rq:pw).focus(); }catch(e){}
  }
  /* LOGGING OUT IS A DEPARTURE, NOT A TIMER. It drops the session and the remembered wrap on
     the site as well as everything this page holds, so a phone handed on is a phone signed out. */
  async function logOut(){
    /* an account open for a visit over one this phone keeps (Keep at the Replace question) signs
     out alone: the kept account stays remembered here and on the site, and so do its alerts on this phone, and so
     does the record of what this phone has seen, which is the kept account's as well */
    var rec=remGet(), other=!!rec&&rec.u!==user, tok=!other&&rec?rec.t||null:null, s=session, ep=null, ho=keepMinted;
    keepMinted=[];
    if(!other){ remClear(); try{ localStorage.removeItem(SEEN); }catch(e){} payqDrop(); }
    lock();
    /* S1 1.42: this phone's alerts go too, here and on the site, and the site is told even when the session
       has lapsed, so the remembered wrap does not outlive the Log out */
    if(!OWNER){ try{ var sub=await phoneSub(); if(sub){ ep=sub.endpoint; if(!other) await sub.unsubscribe(); } }catch(e){} }
    if(s||tok||ep||ho.length){
      try{ await fetch('/logout', {method:'POST', headers:{'content-type':'application/json','X-Stmt-Session-Token':s},
        body:JSON.stringify({token:tok, endpoint:ep, handover:ho})}); }catch(e){ /* the page has forgotten it either way */ }
    }
  }
  /* this phone's push subscription, or null; asking never registers anything */
  async function phoneSub(){
    if(!('serviceWorker' in navigator)||!navigator.serviceWorker.getRegistration) return null;
    var reg=await navigator.serviceWorker.getRegistration();
    return reg&&reg.pushManager?await reg.pushManager.getSubscription():null;
  }
  /* SIGN OUT IS A TAP AND A TAP AGAIN, on the one control and never the browser's confirm. The
     first tap arms it and says so in its own words; a second inside LOCK_MS signs out exactly as it did (logOut); left alone the
     arm lets go by itself and the words come back. His own way back to his list, which shares the id on his page, is a plain tap. */
  var LOCK_MS=4000, lockEl=document.getElementById('lock'), lockLbl=document.getElementById('lockT'), lockArm=null;
  function lockRest(){ if(lockArm){ clearTimeout(lockArm); lockArm=null; } if(!OWNER) setW(lockLbl,'dev.out'); }
  lockEl.addEventListener('click', function(){
    if(OWNER){ logOut(); return; }
    if(lockArm){ lockRest(); logOut(); return; }
    setW(lockLbl,'dev.outAsk'); lockArm=setTimeout(lockRest, LOCK_MS);
  });
  /* S1 1.5: A LAPSED SESSION SAYS SO AT ONCE, IN VIEW, where the fifteen minutes had run out in
     silence. S3 3.5, HIS D1: IT REOPENS ITSELF FROM THE REMEMBERED PHONE. api() asks the phone's own
     memory for a fresh session, once, and repeats the request, so nobody is stranded on a page that looks alive.
     Only with nothing remembered does a Sheet say "You were signed out on this phone" over what they were doing,
     carrying the door's own form, and a sign-in there keeps the draft. The bar keeps a line with the way back,
     for a Sheet that was closed, or a site that could not be reached to reopen. */
  var lapse=document.getElementById('lapse'), opening=document.getElementById('opening'),
      outSheet=document.getElementById('outSheet'),
      doorBox=document.getElementById('doorBox');
  var reopening=null;
  /* THE PHONE REOPENS ONLY THE ACCOUNT ON SCREEN. It remembers one account, and another can be
   open for a visit (Keep at the Replace question, or the door with the tick off): a lapse there would otherwise reopen the
   remembered one, draw it in silence and send the waiting request again on its session, an order included. */
  function keptMine(){ var r=remGet(); return !!r&&!!user&&r.u===user; }
  function reopen(){
    if(OWNER||!keptMine()) return Promise.resolve(false);
    if(!reopening) reopening=openRemembered(true).then(function(v){ reopening=null; return v; }, function(){ reopening=null; return false; });
    return reopening;
  }
  /* what a lapse lets go besides the page's own: his script adds the one unlock's lock (stmt/owner.js), a customer's page adds nothing */
  var lapseHooks=[];
  function lapsed(){
    maintSet(false);   /* a lapsed page is the door's again, its taps its own */
    lapseHooks.forEach(function(f){ f(); });
    voiceStop(true);   /* chat step 5: a recording stops with the lapse, kept ready in its box for the same account (another's sign-in drops it, enter) */
    /* S4 fix: the order sheet lies over the bar, so a lapse closes it; Continue is then in reach, and the sheet will
       not open again until it is tapped (sheetOpen). What was chosen and typed in it stays in draft, bar what sheetClose lets go:
       who it is for (the reopened sheet asks it afresh), and an amend, a pool and its source. The same account let in again opens it
       again at the form (enter), so an order they were writing is kept, as S3 3.5 keeps it */
    if(osh&&!view&&(draft.step==='form'||draft.step==='check'||draft.step==='ask')) draft.sheetBack=true;
    ynShut(true);   /* a question open when the session lapses goes with it, never left over the door */
    faceClose();   /* and so does the lock's offer, which needs the session */
    if(THEME) THEME.shut();   /* and the theme's sheet: what was only tried goes back */
    sheetClose();
    if(poll){ clearInterval(poll); poll=null; }
    if(!lapse.hidden) return;
    var kept=keptMine();
    setW(document.getElementById('lapseT'),kept?'lapse.kept':'lapse.out');
    setW(document.getElementById('lapseGo'),kept?'door.again':'door.go');
    lapse.hidden=false;
    if(!kept) openSignedOut();
  }
  var doorNext=null, doorHome=null, codeHome=null;
  function openSignedOut(){
    if(OWNER||!outSheet||!outSheet.hidden) return;
    doorNext=doorBox.nextSibling; doorHome=doorBox.parentNode;
    document.getElementById('outForm').appendChild(doorBox);
    if(user) un.value=user;
    say('');
    sheetUp(outSheet); behind(); bkOpen('out',closeSignedOut);
    try{ pw.focus(); }catch(e){}
  }
  /* quiet (=== true) when the page is leaving it, a sign-in done or a log out: focus has nowhere to go back to. Otherwise back to the bar's Sign in, whichever way it closed */
  function closeSignedOut(quiet){
    if(!outSheet||outSheet.hidden) return;
    sheetDown(outSheet); behind(); bkDrop('out');
    /* S3 fix: back where it came from, and the code screen too if the Sheet took it */
    (doorHome||gate).insertBefore(doorBox, doorNext&&doorNext.parentNode===(doorHome||gate)?doorNext:null); doorBox.hidden=false;
    if(codeHome&&outSheet.contains(codeBox)){ codeHome.p.insertBefore(codeBox, codeHome.n); codeBox.hidden=true; }
    if(quiet!==true) focusBack(null,function(){ return document.getElementById('lapseGo'); });
  }
  if(outSheet){
    document.getElementById('outX').addEventListener('click', function(){ closeSignedOut(); });
    sheetWire(outSheet,function(){ closeSignedOut(); });
    document.addEventListener('keydown', function(ev){ if(ev.key==='Escape') closeSignedOut(); });
  }
  document.getElementById('lapseGo').addEventListener('click', async function(){
    if(OWNER) return;
    if(!keptMine()){ openSignedOut(); return; }
    /* the line stays until the phone is back in: enter() takes it away; a refusal forgets the phone, so it is redrawn */
    if(!(await reopen())){ lapse.hidden=true; lapsed(); return; }
    await oReread();
  });

  /* ---- S7 7.1: THE PLACES. Home, Prices, Orders, Account, and Rewards for an associate.
     One is shown at a time, and its buttons on the bar and the rail carry aria-current, which the recipes draw. A
     place this account does not have (Rewards for a customer, Prices over the line) is Home. Each has an address, so
     a place a reader was in is where the page opens again; only a tap writes it, and only over an address that is
     empty or a place's, never over a key the Keep Sheet wrote there (S3 3.10). ---- */
  function placeOf(h){ var m=/^#([a-z]+)$/.exec(h||''), p=m&&PLACES.filter(function(x){ return x[2]===m[1]; })[0]; return p?p[0]:''; }
  /* on his page the address is his own (#orders, #record, ...), so a customer's place is never read off it, and the
     account he opens to view always opens on Home */
  var wantPlace=OWNER?'':placeOf(location.hash);
  function placeShow(t,tapped){
    if(!PANEL[t]||placeBtns(t)[0].hidden) t='home';
    sheetClose();
    tab=t; tabs.setAttribute('data-place',t);
    voiceAway();   /* chat step 5: an order's recording stops once its place is left, kept ready in its box */
    [].forEach.call(tabs.querySelectorAll('button[data-t]'),function(b){ if(b.getAttribute('data-t')===t) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); });
    Object.keys(PANEL).forEach(function(k){ PANEL[k].hidden=k!==t; });
    /* Home's place is shown with Home and hidden with every other, as Ambient reads only the place shown */
    var hp=pHome.parentNode; if(hp&&hp.classList.contains('amb-place')) hp.hidden=pHome.hidden;
    placeTitle();
    oTabsShow();
    if(TALLY) TALLY.at();
    if(tapped&&(!location.hash||placeOf(location.hash))){
      var p=PLACES.filter(function(x){ return x[0]===t; })[0];
      try{ history.replaceState(history.state,'',location.pathname+location.search+'#'+p[2]); }catch(e){}
    }
    window.scrollTo(0,0);
    /* the shell's screen is what scrolls now, so a place opens at its top */
    var scr=tabs.querySelector('.amb-screen'); if(scr) scr.scrollTop=0;
    /* S5: an order drawn open while the place was elsewhere is seen when they turn to the place themselves. Only a tap:
       a road aimed at another order (a row on Home, a banner, See the order, Pay) passes here before drawing it, and
       the order left open would be marked seen without ever being shown */
    if(t==='order'&&tapped){ var o=oFind(draft.oShown||''); if(o){ seeIt(o); oSync([o.id]); } }
  }
  tabs.addEventListener('click', function(ev){
    var b=ev.target.closest('button[data-t]'); if(b) placeShow(b.getAttribute('data-t'),true);
  });
  /* the header names the place; Home greets them for the hour off their own device, or welcomes a new account, and says
     when this phone keeps them signed in */
  function placeTitle(){
    setW(document.getElementById('placeT'),tab==='home'?(fresh()?'home.welcome':hail()):'place.'+tab);
    /* that this phone keeps them signed in is no longer said under the title; This device under Account says it */
  }
  /* an account with nothing on it yet: no statement, and no order */
  function fresh(){ return !!bundle&&!bundle.statements.length&&!orders.length; }
  /* WHAT COULD NOT BE READ SAYS SO, with Try again, and is never drawn as an empty or an older
     account. The live document held for (bad), and orders whose read failed (ordersFailed, kept as they last stood). */
  var ordersFailed=false;
  /* PHASE 7D4: A READ THAT FAILS AFTER ONE THAT WORKED SAYS WHEN THE PAGE LAST READ, and leads Home in place of the
     figure it can no longer vouch for: "Not updated since 10:42" in Kuala Lumpur, 24 hours, and the day as DD Mon once it is not today. The
     orders' read keeps the time (every ten seconds and on a return), so being offline and a read the site refused both come to it; the next
     good read clears the line and brings the figure and its Pay back. A page that has not yet read once has nothing to date, and says what
     it said before (unreadNode). */
  var readAt=0;
  function staleNow(){ return !!session&&!view&&!OWNER&&ordersFailed&&readAt>0; }
  function readSince(){
    var then=klBits(new Date(readAt).toISOString()), now=klBits(new Date().toISOString());
    return then.day===now.day&&then.month===now.month&&then.year===now.year?then.hour+':'+then.minute:then.day+' '+mon3()[+then.month-1];
  }
  /* what could not be read is a notice that needs care, its Try again a quiet pill beside it */
  function staleNode(){
    var box=el('div','amb-notice amb-notice--warn'); box.setAttribute('data-stale','');
    box.appendChild(ambIcon('info'));
    var p=el('span',null,tw('read.since',{t:readSince()})); p.setAttribute('role','status'); box.appendChild(p);
    return box;
  }
  function liveBad(){ var s=bundle&&bundle.statements.filter(function(x){ return x.live&&x.bad; })[0]; return s?s.bad:''; }
  /* THE STATEMENT BEING BROUGHT UP TO DATE IS NEWS, NOT A WARNING. For the 3 min or so of every deploy
     (the Desk's new build live, its statements not yet published) every account reads acct.updating; the stamp poll re-reads by itself once
     they are, so it is the plain notice and asks nothing of the customer, where one that could not be read keeps the warning's care */
  function unreadNode(key,go){
    var box=el('div',key==='acct.updating'?'amb-notice':'amb-notice amb-notice--warn'); box.setAttribute('data-unread',key);
    box.appendChild(ambIcon('info'));
    var p=el('span',null,tw(key)); p.setAttribute('role','status'); box.appendChild(p);
    if(go&&session&&!view&&!OWNER){
      var b=el('button','amb-pill amb-pill--quiet amb-pill--sm',tw('door.again')); b.type='button';
      b.addEventListener('click',async function(){ b.disabled=true; try{ await go(); }finally{ b.disabled=false; } });
      box.appendChild(b);
    }
    return box;
  }
  async function retryAccount(){ await reread(); if(liveBad()) pickStmt(0); drawPayHead(); }
  async function retryOrders(){ await oReread(); }

  /* ---- ACCOUNT (the plan's section 4) -------------------------------
     The statement as stacked lines, ONE month filter with All first, and This device. No earlier statement is drawn.
     drawAccount(el) is what a place calls: it moves the Account's parts into el (moved, never copied, so every id stays
     one element) and draws what the page holds. The statement itself is drawn by pickStmt, on every open and re-read. */
  function drawAccount(el){
    if(el&&acctEl&&acctEl.parentNode!==el) el.appendChild(acctEl);
    if(bundle&&!out.firstChild) pickStmt(at);
    drawDevice();
  }
  /* the filter and its note sit beside the list they filter, inside the document once it is drawn: parked back
     above it before the document is replaced, so replacing it never takes them with it */
  function parkMonths(){ if(acctEl&&mfil.parentNode!==out.parentNode){ out.parentNode.insertBefore(mfil,out); out.parentNode.insertBefore(mfnote,out); } }
  /* "nothing yet" is said only of an account with no statement, nothing owed and nothing ordered; the orders are read after the account
     opens, so it is drawn again with them (drawPayHead) and goes the moment one is there */
  function nothingDraw(){
    if(!bundle||bundle.statements[at]) return;
    var want=!orders.length&&!(invTotal(nowOf())>0.004), has=!!out.querySelector(':scope > .panel');
    if(want&&!has){ var e=el('div','panel'); e.appendChild(el('p','lead',tw('acct.nothing'))); out.appendChild(e); }
    else if(!want&&has) out.textContent='';
  }
  function pickStmt(i){
    if(!bundle) return;
    at=i;
    parkMonths();
    /* AN ACCOUNT WITH NO ROWS HAS NO STATEMENT AT ALL (tools/stmt-account.mjs mints it so): it says so,
       and Prices and Order are still drawn after it. Reading a body that is not there threw here, and
       the page stopped on a blank tab. */
    var s=bundle.statements[i];
    if(!s){
      out.textContent=''; nothingDraw();
      mfil.hidden=true; mfnote.textContent='';
      return;
    }
    /* C15: never an older document in its place */
    if(s.bad){
      out.textContent=''; out.appendChild(unreadNode(s.bad,s.bad==='acct.unread'?retryAccount:null));
      mfil.hidden=true; mfnote.textContent='';
      return;
    }
    out.innerHTML=s.body;
    /* plan version 7 (7c): the live statement's order lines are Orders' now (their orders, then Earlier by month), so Account keeps the
       money, Refunds and what is still to collect, with no month filter, and Full statement opens the whole document in a Sheet.
       A document without that list (an issue, or a live one published before the lines carried it) is drawn as it was, whole, with its filter. */
    var ol=s.live?out.querySelector('[data-lines="orders"]'):null;
    if(ol){
      ol.remove();
      mfil.textContent=''; mfil.hidden=true; mfnote.textContent=''; AMF.pick=null;
      var fb=el('button','amb-pill amb-pill--quiet',tw('acct.full')); fb.type='button'; fb.id='fsOpen'; fb.setAttribute('data-back','fs:open');
      fb.addEventListener('click',function(){ fsOpen(fb); });
      out.appendChild(fb);
    } else drawMonths();
    window.scrollTo(0,0);
  }
  /* ---- THE FULL STATEMENT (plan version 7, 7c): the live document whole, the month filter working inside it, in the page's Sheet ---- */
  var fsEl=document.getElementById('fsSheet'), fsOut=document.getElementById('fsOut'), fsFrom=null,
      FSMF={root:fsOut, fil:document.getElementById('fsMf'), note:document.getElementById('fsNote'), pick:null, onPick:null};
  function liveDoc(){ return bundle&&bundle.statements.filter(function(x){ return x.live&&!x.bad&&x.body; })[0]||null; }
  function fsOpen(from){
    var lv=liveDoc(); if(!fsEl||!lv) return;
    fsFrom=from||null; fsOut.innerHTML=lv.body; FSMF.pick=null; mfBuild(FSMF);
    sheetUp(fsEl); behind(); bkOpen('fs',fsClose);
    try{ fsEl.focus(); }catch(e){}
  }
  function fsClose(){
    if(!fsEl||fsEl.hidden) return;
    sheetDown(fsEl); behind(); bkDrop('fs'); fsOut.textContent='';
    focusBack(fsFrom,backFind('fs:open'));
  }
  if(fsEl){
    document.getElementById('fsX').addEventListener('click', fsClose);
    sheetWire(fsEl,function(){ fsClose(); });
    document.addEventListener('keydown', function(ev){ if(ev.key==='Escape') fsClose(); });
  }

  /* ---- THE MONTH FILTER -------------------------------
   THE STATEMENT IS NOT BOUND TO A MONTH: it carries every order from the start, and
   this filters it. Each row says which month it belongs to; an undated row belongs to none and
   shows whatever is chosen. What the account stands at is the account's, so the totals under the
   list do not move with the filter, and the line above says so.
   IT OPENS ON THE WHOLE ACCOUNT, the owner's choice: All is the first pill,
   then the months newest first, a short month where they share a year. A row is a table row in an issue and a
   Statement line in the live document; either carries data-m. */
  function monthLabel(m,L){
    var y=m.slice(0,4), mm=+m.slice(5,7);
    return monthsIn(L)[mm-1]+' '+y;
  }
  /* plan version 7: the filter works on a given root, so Account (an issue), the full statement's Sheet and Orders' Earlier each have their own.
     c = {root, fil (the settings list holding the select), note (a status line or null), pick, onPick (or null)} */
  function mfApply(c){
    var rows=c.root.querySelectorAll('[data-m]');
    for(var i=0;i<rows.length;i++){
      var m=rows[i].getAttribute('data-m');
      rows[i].style.display=(!c.pick||m===c.pick)?'':'none';
    }
    /* C9: a list the month leaves empty goes with its heading, Refunds with nothing of that month under it */
    var ls=c.root.querySelectorAll('table.amb-table');
    for(var j=0;j<ls.length;j++){
      var rs=ls[j].querySelectorAll('tbody > tr'), any=false;
      for(var q=0;q<rs.length;q++) if(rs[q].style.display!=='none') any=true;
      var gone=rs.length>0&&!any, hd=ls[j].previousElementSibling;
      ls[j].style.display=gone?'none':'';
      if(hd&&hd.tagName==='H3') hd.style.display=gone?'none':'';
    }
    var msel=c.fil.querySelector('select'); if(msel) msel.value=c.pick||'';
    if(c.note) c.note.textContent=c.pick?tw('acct.showing',{m:Dd(monthLabel,c.pick)}):tw('acct.all');
  }
  /* the select of the months its root holds, All first and the months newest first; hidden under two months. True when it is shown. */
  function mfBuild(c){
    c.fil.textContent='';
    var rows=c.root.querySelectorAll('[data-m]'), seen={}, months=[];
    for(var i=0;i<rows.length;i++){
      var m=rows[i].getAttribute('data-m');
      if(m&&!seen[m]){ seen[m]=1; months.push(m); }
    }
    months.sort().reverse();
    if(c.pick&&months.indexOf(c.pick)<0) c.pick=null;
    if(months.length<2){ c.pick=null; c.fil.hidden=true; if(c.note) c.note.textContent=''; return false; }
    /* the system's Select, All first (the one Orders' Earlier uses) */
    c.fil.appendChild(ambMonthSelect(months,c.pick,function(p){ c.pick=p; if(c.onPick) c.onPick(p); mfApply(c); }));
    c.fil.hidden=false;
    mfApply(c);
    return true;
  }
  var AMF={root:out, fil:mfil, note:mfnote, pick:null, onPick:null};
  function applyMonths(){ mfApply(AMF); }
  function drawMonths(){
    AMF.pick=null;   /* the whole account, and a month is one tap */
    if(!mfBuild(AMF)) return;
    /* beside the list it filters, not above the document's heading */
    var first=out.querySelector('[data-m]'), list=first&&first.closest('table');
    /* above the heading of a list that has one (C9: an account whose first dated rows are its refunds) */
    if(list&&list.previousElementSibling&&list.previousElementSibling.tagName==='H3') list=list.previousElementSibling;
    if(list&&list.parentNode){ list.parentNode.insertBefore(mfil,list); list.parentNode.insertBefore(mfnote,list); }
  }

  /* ---- THIS DEVICE (S7 7.3) -------------------------------------------------------------------------------------
     What this browser does for the account: saving it as an app (the keep card, its first row), its notifications on
     or off, and signing out of it, each answer written on the row that was tapped. drawDev draws the account's other
     devices into #devSlot (S9 9.9). Not on his read-only view: those are not his phones. OFF IS KEPT ON THIS DEVICE:
     the subscription is dropped here and the site told (POST /push/unsubscribe, S9 9.9; a site it could not tell
     forgets it at the next wake it cannot deliver, stmt/push.js), and the automatic re-filing on the way in (askPush)
     waits for a Turn on. */
  /* devBusy is the ticket of the account a tap is in flight for, so it shuts the buttons for that account alone: a sign-out
     while Turn off was still unsubscribing left them shut for the next account on the page (S7R-5 of the stage 7 review) */
  var devEl=document.getElementById('thisDevice'), devRows=document.getElementById('devRows'), devBusy=-1, devNote='';
  var PUSH_OFF='salt-push-off';
  function pushOff(){ try{ return localStorage.getItem(PUSH_OFF)==='1'; }catch(e){ return false; } }
  function pushOffSet(on){ try{ if(on) localStorage.setItem(PUSH_OFF,'1'); else localStorage.removeItem(PUSH_OFF); }catch(e){ /* for this visit only */ } }
  function pushCan(){ return ('serviceWorker' in navigator)&&('PushManager' in window)&&('Notification' in window); }
  /* a row of This device's list is its name and its control; what it
     holds is said to a reader, never drawn, and the control is a Switch or a short value */
  function devRow(label,flag,btn){
    /* a row of the system's settings, the name and its one control; what the row holds is said to a reader (a status), never drawn */
    var li=el('li'), r=el(btn&&btn.tagName==='INPUT'?'label':'div','amb-setting');
    r.appendChild(el('span','amb-setting__name',label));
    var f=el('span','amb-vh'); if(typeof flag==='string') f.textContent=flag; else f.appendChild(flag);
    f.setAttribute('role','status'); r.appendChild(f);
    if(btn) r.appendChild(btn);
    li.appendChild(r);
    return li;
  }
  /* ---- THE BELL ------------------------------------------------------
   On every view of the saved app, in the header. While notifications are not on (not granted, no subscription filed, or
   turned off on This device) it is marked and its call sits beside it, until they are on; a tap on either
   asks, from the tap, so the ask is still a tap (iOS requires one). Refused on this phone, the
   tap opens that phone's Settings steps. Once on, the call goes and the bell stays, plain, opening This device. A phone
   that cannot receive them shows no bell: This device says why. The bell covers confirmations and orders, so no other
   control asks for notifications. */
  var bellBoxEl=document.getElementById('bellBox'), bellEl=document.getElementById('bell'), bellCall=document.getElementById('bellCall'),
      bellSheetEl=document.getElementById('bellSheet'), bellBusy=false;
  function pushOn(){ return !!draft.pushed||(pushCan()&&Notification.permission==='granted'&&!!draft.pushDone&&!pushOff()); }
  function drawBell(){
    if(!bellBoxEl) return;
    bellBoxEl.hidden=!(STANDALONE&&!!session&&!view&&!OWNER&&pushCan());
    if(bellBoxEl.hidden) return;
    var on=pushOn(), k=on?'bell.on':'bell.off';
    bellBoxEl.classList.toggle('cbell--off',!on);
    bellCall.hidden=on; bellCall.disabled=bellBusy; bellEl.hidden=!on;   /* one control at a time */
    bellEl.setAttribute('data-wl',k); bellEl.setAttribute('aria-label',tw(k));
  }
  async function bellTap(){
    if(pushOn()){ placeShow('stmt',true); try{ document.getElementById('devRows').scrollIntoView(); }catch(e){} return; }
    if(Notification.permission==='denied'){ openBell(); return; }
    if(bellBusy) return;
    bellBusy=true; drawBell();
    await subscribePush();
    bellBusy=false; drawDevice();
  }
  function openBell(){
    if(!bellSheetEl) return;
    document.getElementById('bellIos').hidden=!IOS;
    document.getElementById('bellDroid').hidden=IOS||!ANDROID;
    document.getElementById('bellDesk').hidden=IOS||ANDROID;
    sheetUp(bellSheetEl); behind(); bkOpen('bell',closeBell);
    try{ bellSheetEl.focus(); }catch(e){}
  }
  function closeBell(){
    if(!bellSheetEl||bellSheetEl.hidden) return;
    sheetDown(bellSheetEl); behind(); bkDrop('bell');
    focusBack(bellEl.hidden?bellCall:bellEl);   /* while they are off the bell itself is hidden, so focus returns to the call */
  }
  if(bellBoxEl){
    bellEl.addEventListener('click', bellTap);
    bellCall.addEventListener('click', bellTap);
    document.getElementById('bellX').addEventListener('click', closeBell);
    document.getElementById('bellDone').addEventListener('click', closeBell);
    sheetWire(bellSheetEl,function(){ closeBell(); });
    document.addEventListener('keydown', function(ev){ if(ev.key==='Escape') closeBell(); });
  }
  function devBtn(t,go){ var b=el('button','amb-pill amb-pill--quiet',t); b.type='button'; b.disabled=devBusy===ticket; b.addEventListener('click',go); return b; }
  /* the Switch: on or off, its name the row's, free unless a tap for this account is still in flight; a native checkbox, so a tap flips it and the page answers */
  function devSwitch(on,label,go,act){ var b=el('input','amb-switch'); b.type='checkbox'; b.setAttribute('data-act',act); b.setAttribute('role','switch'); b.checked=!!on; b.setAttribute('aria-label',label); b.disabled=devBusy===ticket; b.addEventListener('change',go); return b; }
  function devValue(t){ return el('span','amb-setting__value',t); }
  function drawDevice(){
    drawBell();
    if(!devEl) return;
    devEl.hidden=!session||view||OWNER;
    if(devEl.hidden) return;
    var own=THEME?[themeRow()]:[];
    var on=!!draft.pushed||(pushCan()&&Notification.permission==='granted'&&!!draft.pushDone), said=devNote||noteSaid(draft.pushNote);
    var note=document.getElementById('devNote'), why='';
    /* why none here, and the way to a browser that takes them, from the device engine (nfy.<code>, stmt/words.js) */
    if(!pushCan()){ why=tw('nfy.'+DEVICE.notifyNone(DEVD),{browser:tw('br.'+DEVD.browser)}); own.push(devRow(tw('push.h'),why,devValue(tw('push.notHere')))); }
    else if(on) own.push(devRow(tw('push.h'),said||tw('push.devOn'),devSwitch(true,tw('push.h'),devPushOff,'account.push')));
    else own.push(devRow(tw('push.h'),said||tw('push.devOff'),devSwitch(false,tw('push.h'),devPushOn,'account.push')));
    /* while they are on, one banner to this device alone */
    if(on&&pushCan()){ var tb=el('button','amb-action',tw('push.test')), tl=el('li'); tb.type='button'; tb.setAttribute('data-act','account.push-test'); tb.disabled=devBusy===ticket; tb.addEventListener('click',devPushTest); tl.appendChild(tb); own.push(tl); }
    /* the line under the list: why there are none on this browser, or what a tap was answered */
    if(note) note.textContent=why||said||'';
    /* their switch for announcements from us, the account's own and kept on its thread, beside Notifications; never on
       his own account, which is told nothing */
    if(!admin){ var annOn=!(thread&&thread.annOff); own.push(devRow(tw('ann.h'),annNote||tw(annOn?'ann.devOn':'ann.devOff'),devSwitch(annOn,tw('ann.h'),annFlip,'account.announce'))); }
    /* Saving the app is optional; the install guide sits with this device's settings. */
    if(STANDALONE) own.push(devRow(tw('dev.saved'),tw('dev.inIt'),devValue(tw('dev.yes'))));
    if(admin){
      var adminControls=el('span');
      if(adminNote) adminControls.appendChild(devValue(adminNote));
      adminControls.appendChild(devBtn(adminBusy?tw('admin.going'):tw('admin.open'),ADMIN?adminGo:function(){ location.assign('/admin'); }));
      own.unshift(devRow(adminName||tw('admin.go'),'',adminControls));
    }
    devPut('own',own);
  }
  /* Tell customers: the switch turned, sent on the thread's own road under a fresh id; the thread that comes back is what the switch then shows, and a
     refusal says so on the row and leaves the switch where the book has it */
  var annNote='';
  async function annFlip(ev){
    var mine=ticket, off=!(ev&&ev.target&&ev.target.checked);
    if(devBusy===mine) return;
    devBusy=mine; annNote=''; drawDevice();
    var r=await api('/thread',{annOff:off,rid:mintRid()});
    if(mine!==ticket) return;
    devBusy=-1;
    if(r.body&&r.body.ok) thPut(r.body.thread); else annNote=r.body&&r.body.lost?tw('x.checkConn'):wErr(r.body,'e.busy');
    drawDevice();
  }
  /* his door goes on once the lock has been offered and answered, or at once on a locked phone; a passkey that found
     nothing on this phone waits for the password road to file this phone's wrap (pkAttach), which comes back here (adminLater) */
  var adminLater=false;
  function adminGo(){
    if(pkWait){ adminLater=true; return; }
    faceOffer(adminEnter);
  }
  async function adminEnter(){
    if(adminBusy||!session) return;
    var mine=ticket, j=null;
    adminBusy=true; adminNote=''; drawDevice();
    try{ var r=await fetch('/admin/enter',{method:'POST',headers:{'content-type':'application/json','X-Stmt-Session-Token':session},body:'{}'}); j=await r.json(); }catch(e){ j=null; }
    if(mine!==ticket) return;
    adminBusy=false;
    if(j&&j.ok&&(j.go==='/all'||j.go==='/staff')){ location.assign(j.go+'?from=admin'); return; }   /* or staff to their own page */
    adminNote=wErr(j,'e.busy');
    drawDevice();
    if(ADMIN) placeShow('stmt');
  }
  async function devPushOn(){
    var mine=ticket;
    devBusy=mine; devNote=''; draft.pushNote=''; drawDevice();
    await subscribePush();
    if(devBusy===mine) devBusy=-1;
    drawDevice();
  }
  /* SEND A TEST: the site rings this device's own record and no other (POST /push/test). One the push service has given up on is
     answered gone, so this device is subscribed again and asked once more; a banner that does not show is held by the device, so the line
     says where it keeps the switch */
  async function devPushTest(){
    var mine=ticket, j={};
    if(devBusy===mine) return;
    devBusy=mine; devNote=tw('push.testing'); drawDevice();
    try{
      for(var go=0;go<2;go++){
        var sub=await phoneSub(), r=sub?await api('/push/test',{endpoint:sub.endpoint}):null;
        if(mine!==ticket) return;
        j=r?(r.body||{}):{ok:true,gone:1};
        if(!j.gone||go) break;
        if(sub) await sub.unsubscribe();
        draft.pushed=false; draft.pushDone=false;
        await subscribePush();
        if(mine!==ticket) return;
      }
    }catch(e){ j={}; }
    if(devBusy===mine) devBusy=-1;
    if(mine!==ticket) return;
    devNote=j.ok&&j.sent?tw('push.tested')+' '+tw('nfy.'+DEVICE.notifyWay(DEVD),{browser:tw('br.'+DEVD.browser)}):tw(j.ok&&j.wait?'push.testWait':'push.testFail');
    drawDevice();
  }
  async function devPushOff(){
    var mine=ticket;
    devBusy=mine; devNote=''; drawDevice();
    var failed=false, ep=null;
    try{ var sub=await phoneSub(); if(sub){ ep=sub.endpoint; await sub.unsubscribe(); } pushOffSet(true); draft.pushed=false; draft.pushDone=false; draft.pushNote=''; }
    catch(e){ failed=true; }
    /* S9 9.9: the site drops this phone's own push record on its session, for the same account only */
    if(!failed&&ep&&mine===ticket&&session){ try{ await api('/push/unsubscribe',{endpoint:ep}); }catch(e){} }
    if(devBusy===mine) devBusy=-1;
    if(mine!==ticket) return;
    if(failed) devNote=tw('push.offFail');
    drawDevice(); drawOrder();
  }

  /* ---- THE THEME (his word of 27 Dec 2026) ------------------------------------------------------------
     Lagoon, Flare, Dusk or Slate, and Light, Dark or System: asked once a person is in and nothing says which they chose, then changed from
     Theme under This device. SaltLook is the one engine, put on the page in its head: the sheet, the ask and the two copies, this device's and the
     account's (/account/look). His page sends its own road and says its own line (stmt/owner.js).
     A page told to keep still (lookScript) wears what is kept, with no control of it, and asks for nothing.
     Night, Tide and their store stay gone. */
  var themeLead='', themeRoad=function(v){ return api('/account/look',v).then(function(r){ return r.body; }); }, themeMay=function(){ return !!session&&!view&&lapse.hidden; }, themeDrawn=function(){ drawDevice(); };
  function themeWords(){
    var w={title:tw('theme.h'), lead:themeLead||tw('theme.p'), mood:tw('theme.mood'), modes:tw('theme.modes'), hint:tw('theme.hint'), done:tw('theme.done'), close:tw('x.close')};
    SaltLook.MOODS.concat(SaltLook.MODES).forEach(function(k){ w[k]=tw('theme.'+k); });
    return w;
  }
  var THEME=SaltLook.still?null:SaltLook.begin({doc:document, store:function(){ return localStorage; }, key:SaltLook.key, words:themeWords,
    glyph:function(id,cls){ return '<svg class="amb-icon'+(cls?' '+cls:'')+'" aria-hidden="true"><use href="#amb-'+id+'"/></svg>'; },
    read:function(){ return themeRoad(); }, send:function(v){ return themeRoad(v); }, may:function(){ return themeMay(); },
    show:function(d,shut){ sheetShow(d,shut); bkOpen('theme',shut); behind(); try{ d.focus({preventScroll:true}); }catch(e){} },
    hide:function(d,from){ sheetDown(d); d.remove(); bkDrop('theme'); behind(); if(from) focusBack(from,function(){ return document.querySelector('[data-act="account.theme"]'); }); },
    drawn:function(){ themeDrawn(); }});
  /* WHAT IS OPENED AND TAPPED IS COUNTED (stmt/tally.js): the place or the sheet, the control's name in this code, and how many, never who or what it said. A step of
     the order sheet is a sheet of its own, so how far an order got can be read. It goes to /tally on the session as the page is left, and by itself: a count
     refused or lost ends no session and says nothing. His page names his own places and sends its own road (stmt/owner.js). */
  var tallyAt=function(){ return OWNER?'':session?PLACES.filter(function(x){ return x[0]===tab; })[0][2]:'door'; }, tallyRoad='/tally', tallyMay=function(){ return !!session; };
  var TALLY=window.SaltTally?SaltTally.begin({doc:document, now:function(){ return Date.now(); }, place:function(){ return tallyAt(); }, may:function(){ return tallyMay(); },
    sheet:function(d){ return osh&&d===osh.box?'order.'+(draft.step||'form'):''; }, name:function(e){
      /* the words this code itself writes into these, a few each: a control's key before any count or id after it, and which step, tab, line or start it is */
      var k=/^([a-z]+)[0-9]*(:|$)/.exec(e.getAttribute('data-k')||e.getAttribute('data-back')||''), w='';
      ['st','otab','glance','start','attach','line-act'].forEach(function(a){ var v=e.getAttribute('data-'+a); if(v&&/^[a-z]+$/.test(v)) w=a+'.'+v; });
      return w||(k?k[1]:''); },
    send:function(b){ return fetch(tallyRoad,{method:'POST', cache:'no-store', keepalive:true, redirect:'manual', headers:Object.assign({'content-type':'application/json'}, session&&!OWNER?{'X-Stmt-Session-Token':session}:{}),
      body:JSON.stringify(b)}).then(function(r){ return r.ok; }); }}):null;
  /* its row under This device: what it is set to now, opening the sheet */
  function themeRow(){
    var li=el('li'), b=el('button','amb-setting'); b.type='button'; b.setAttribute('data-act','account.theme');
    b.appendChild(el('span','amb-setting__name',tw('theme.row'))); b.appendChild(el('span','amb-setting__value',THEME.say())); b.appendChild(ambIcon('next','sm'));
    b.addEventListener('click',function(){ THEME.open(b); });
    li.appendChild(b); return li;
  }

  /* the statements a customer has: the first opens, the rest are at the foot */
  function show(b){
    bundle=b;
    gate.hidden=true; if(roster) roster.hidden=true;
    barw.hidden=false; tabs.hidden=false; drawKeep(); drawBell();
    /* S7 7.1: whose account this is, in the header and at the foot of the rail; on his read-only view the bar says it */
    /* Rewards is an associate's alone, and nobody else is shown the place at all. The mark alone opens
     it, not a sealed card, so an associate the publish has not yet written one for still has their links
     (gated on the mark, not the card); a panel with no card says when it comes and still carries the links. */
    placeHide('card',!assoc);
    drawRewards(pCard);
    var lv=b.statements.filter(function(s){ return s.live; })[0];
    /* C15: a live document that would not open leaves the gate where it last stood */
    if(!(lv&&lv.bad)){ payDue=lv&&lv.pay&&lv.pay.now?lv.pay:null; liveAt=lv&&lv.at||''; }
    setHold();
    pickStmt(0);
    drawAccount(pStmt);
    drawHome();
  }

  /* ---- THEIR OWN CARD ----------------------------------
     "Associates see their own live report card, by month, from the start." It is sealed onto their
     own record beside the statement and the price list, so it opens with their password and nobody
     else's. What it does NOT carry is stated in tools/book.mjs: no share of his revenue, no stars,
     no rank, no margin. The reward's distance to the next unit is a SHARE of one unit and is drawn
     as a bar, his instruction, because the unit itself is a margin figure.
     THE MONTHS WORK AS THE STATEMENT'S DO: every line from the start, the newest month
     open, All one tap away, and the position below does not move with the filter. */
  function cardMonths(p){
    var seen={}, ms=[];
    (p.lines||[]).forEach(function(l){ var m=(l.date||'').slice(0,7); if(m&&!seen[m]){ seen[m]=1; ms.push(m); } });
    return ms.sort().reverse();
  }
  /* ---- REWARDS ---------------------------------------------------------
   An associate's place opens on the reward in units with its bar, then the card by month.
   drawRewards(el) is what a place calls: it draws into el from then on; drawCard redraws wherever that is. */
  var rewardsEl=pCard;
  /* an associate's alone: a place built before anybody signs in reads nothing (the links read needs a session) */
  function drawRewards(el){ if(el) rewardsEl=el; if(assoc) drawCard(); }
  function drawCard(){
    var box=rewardsEl;
    box.textContent='';
    if(!card||!card.products||!card.products.length){ box.appendChild(hSay(tw('rew.later'))); return; }
    box.appendChild(hHead(tw('rew.h')));
    box.appendChild(hSay(tw('rew.lead')));
    /* a cash loan to them is paid back in cash or cleared by their sales, so they can track it: what is still owed, and a bar
       for the part their sales already cover (card.loans, tools/book.mjs CARD_LOAN_FIELDS). A share and amount the book already says; no margin */
    var lu=loanRows(); if(lu) box.appendChild(lu);
    card.products.forEach(function(p){
      var pane=el('div','hprod');
      /* THE REWARD IN UNITS, AND A BAR TO THE NEXT, first in the pane: a meter row, the book's mark its thumb. No amount of margin anywhere
       near it. A book with no reward is headed by its mark alone, named by the shape. In Ambient's parts. */
      var rw=p.reward, led=false;
      if(rw){
        /* S8 8.3: and how to take it, which the line never said; only where there is some to take. S13: a sentence a case */
        var said=tw('rew.'+(rw.held?'held':rw.left>0?'ask':'none')+(rw.earned!==rw.left?'P':''),
          {left:Uq(rw.left,p.unit), earned:Uq(rw.earned,p.unit), taken:Uq(rw.taken,p.unit)});
        var pc=rw.next!=null?Math.round(rw.next*100):null;
        var rr=hRow({tag:'li', meter:pc!=null, attrs:{'data-reward-book':p.product}, thumb:markThumb(p.product), title:pc!=null?tw('rew.next'):said, sub:pc!=null?said:'', amount:pc!=null?pc+'%':''});
        if(pc!=null) rr.appendChild(hMeter(pc));
        var ru=el('ul','amb-list amb-list--ruled'); ru.appendChild(rr); pane.appendChild(ru); led=true;
        /* R3 (plan version 6): the first-week orders of people they brought in that counted toward it, a count and nothing else */
        if(+rw.r3>0) pane.appendChild(hSay(tw(+rw.r3===1?'rew.r3One':'rew.r3',{n:String(rw.r3)})));
      }
      if(!led){ var h3=el('h3','hbook'); h3.setAttribute('aria-label',pshape(p.product)); h3.appendChild(markThumb(p.product,'lg')); h3.appendChild(shapeName(p.product,'pmark__name')); pane.insertBefore(h3,pane.firstChild); }
      var sm=p.summary||{}, st=el('div','amb-settings'), sl=el('ul','amb-settings__list');
      [[tw('rew.bought'),rm(sm.bought||0)],
       [tw('rew.sold'),rm(sm.soldFor||0)],
       [tw('rew.onward'),String(sm.onward||0)],
       [tw('rew.brought'),rm(sm.introduced||0)],
       [tw('rew.people'),String(sm.referred||0)]].forEach(function(r){
        var li=el('li'), d=el('div','amb-setting'); d.appendChild(el('span','amb-setting__name',r[0])); d.appendChild(el('span','amb-setting__value',r[1])); li.appendChild(d); sl.appendChild(li);
      });
      st.appendChild(sl); pane.appendChild(st);
      /* the lines, with their own month select (more than five months, a list that grows: a Select) */
      var months=cardMonths(p), pick=cardMonth==null?(months[0]||''):cardMonth;
      if(months.length>1){
        var fl=el('label','amb-field mos'), sw=el('span','amb-select'), sel=el('select','amb-input');
        fl.appendChild(el('span','amb-field__label',tw('acct.month')));
        months.concat(['']).forEach(function(m){ var o=el('option',null,m?monthLabel(m):tw('acct.allPill')); o.value=m; o.selected=m===pick; sel.appendChild(o); });
        sel.addEventListener('change',function(){ cardMonth=sel.value; drawCard(); });
        sw.appendChild(sel); sw.appendChild(ambIcon('chevron','amb-icon--sm')); fl.appendChild(sw); pane.appendChild(fl);
      }
      var shown=(p.lines||[]).filter(function(l){ return !pick||(l.date||'').slice(0,7)===pick; });
      if(!shown.length) pane.appendChild(hSay(tw('rew.noMonth')));
      else {
        /* each book's lines stand apart, a month's select between, so each takes
           Ambient's amb-table--even and the columns meet down the page */
        /* and where there is no room each line is brief (Fable's review): what it was its title, its amount trailing, its day and size under it */
        var t=el('table','amb-table amb-table--stack amb-table--even amb-table--brief'), th=el('thead'), tr=el('tr');
        [[tw('rew.date'),'is-day'],[tw('rew.what'),''],[tw('sh.size'),'is-num'],['Amount','is-num']].forEach(function(c){ var h=el('th',c[1]||null,c[0]); h.setAttribute('scope','col'); tr.appendChild(h); });
        th.appendChild(tr); t.appendChild(th);
        var tb=el('tbody');
        shown.forEach(function(l){
          var row=el('tr'), cells=[[tw('rew.date'),ymdDay(l.date),'is-day amb-table__bare'],[tw('rew.what'),tw(l.kind==='own'?'rew.bought':'rew.through'),'',1],[tw('sh.size'),unitsOf(l.qty,p.unit),'is-num amb-table__bare'],['Amount',rm(l.rm),'is-num amb-table__lead amb-table__bare']];
          cells.forEach(function(c){ var td=el(c[3]?'th':'td',c[2]||null,c[1]); if(c[3]) td.setAttribute('scope','row'); else td.setAttribute('data-label',c[0]); row.appendChild(td); });
          tb.appendChild(row);
        });
        t.appendChild(tb); pane.appendChild(t);
      }
      box.appendChild(pane);
    });
  }

  /* ---- PRICES: the week's list, one block per product ---- */
  /* HIS INSTRUCTION: GREETED AS PERSONALLY AS POSSIBLE. As personally as this site can,
     which is the honest limit: no name of any customer exists anywhere it can reach, by the rule that
     keeps plaintext names off the cloud, so the greeting is built from what their own sealed record
     holds. The hour is theirs, off their own device; the month is the one their first order falls in.
     S7 7.1: the greeting is Home's heading now, and the month stays on Prices. */
  /* S13: the greeting's key */
  function hail(){
    var h=new Date().getHours();
    return h<12?'home.morning':h<14?'home.noon':h<18?'home.afternoon':'home.evening';
  }
  /* a moment as the Prices stamp says it, "24 Sep 2026, 11:59", in Kuala Lumpur (no weekday, the year kept) */
  function pricesAt(iso,L){
    try{ var p=klBits(iso); return dmyOf(p,L)+', '+p.hour+':'+p.minute; }
    catch(e){ return ''; }
  }
  function monthOf(d,L){
    var m=/^(\\d{4})-(\\d{2})/.exec(String(d||'')); if(!m) return '';
    return monthsIn(L)[+m[2]-1]+' '+m[1];
  }
  /* F4: THE LIGHT, a coloured border round the book's mark, its words in the heading's name and, on any but green with a day
     set, "More by DD Mon" under it (Available, Selling fast, Low on stock, Out of stock; red reads Pre-order). Sealed with the list, so it is as fresh as the last publish; nothing refuses an order. */
  function dmShort(s,L){ var m=/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(String(s||'')); return m?m[3]+' '+mon3(L)[+m[2]-1]:''; }
  function supLit(p){ var s=p&&p.supply; return s&&(s.light==='green'||s.light==='yellow'||s.light==='amber'||s.light==='red')?s:null; }
  /* the light's word stands with the mark too, the status in the light's colour.
     The light is Home's chip (hLight: its dot and its word), the one function both places call; beside the book's
     mark in the heading, which says it once, so the chip itself is hidden from a reader */
  function supplyMark(h,pane,p){
    var s=supLit(p); if(!s) return;
    h.setAttribute('aria-label',pshape(p.product)+', '+tw('sup.'+s.light));
    var c=hLight(s.light); c.setAttribute('aria-hidden','true'); h.appendChild(c);
    if(s.light!=='green'&&dmShort(s.by,'en')) pane.appendChild(el('p','amb-muted sub2',tw('sup.by',{d:Dd(dmShort,s.by)})));
    else if(s.light==='red'&&!ro()&&!hold) pane.appendChild(el('p','amb-muted sub2',tw('sup.pre')));
  }
  /* a book with nothing free takes the order as a pre-order, said on the check
     beside the line, with the day he expects the next lot when he set one; nothing refuses or holds it */
  function preNote(product,many){
    var P=sold().filter(function(x){ return x.product===product; })[0], s=supLit(P); if(!s||s.light!=='red') return null;
    var n=pNote(dmShort(s.by,'en')?tw('sh.preBy',{d:Dd(dmShort,s.by)}):tw('sh.pre')); n.setAttribute('data-pre','');   /* no book in an attribute (S7R-2) */
    if(many) n.lastChild.insertBefore(markLead(product,20),n.lastChild.firstChild);
    return n;
  }
  /* a plain line of words under the place's title, and a notice (the system's Notice: its icon, then the words) */
  function pLine(t){ return el('p','amb-muted',t); }
  function pNote(t,id,warn){ var n=el('div','amb-notice'+(warn?' amb-notice--warn':'')); if(id) n.id=id; n.appendChild(ambIcon('info')); n.appendChild(el('span',null,t)); return n; }
  var stN=0;
  function drawPrices(){
    pPrices.textContent='';
    /* V5: from pay.hide after the handover the prices are hidden until the overdue amount is paid */
    if(hidePrices){ pPrices.appendChild(pNote(tw('pr.hidden',{rm:rm(odLeft())}),'',true)); return; }
    var soon=((prices&&prices.soon)||[]).concat(((prices&&prices.products)||[]).filter(function(x){ return !(x.sizes&&x.sizes.length); }));
    if(!prices||((!prices.products||!prices.products.length)&&!soon.length)){
      pPrices.appendChild(pLine(tw('pr.none')));
      return;
    }
    /* THE STAMP SAYS WHEN THE LIST WAS WRITTEN, "Prices as at Thu 24 Sep, 11:59" in Kuala Lumpur, since "for the week
       of" would stay on an open page for good; a list sealed with no time keeps its week. Every size is a tap. */
    var tapTo=!ro()&&!hold;
    bsPanes=[]; supPanes={}; stPanes={};
    /* ONE LINE OVER THE LIST: the stamp and that delivery is extra; a tap opens the rest (how it is charged, when they are told, cancelling at no cost), so
       the first book stands on the first screen */
    var gf=el('details','amb-disclose amb-disclose--fold prfold'), gs=el('summary','amb-disclose__head'), gb=el('div','amb-disclose__body'), stamped=!!(prices.at&&pricesAt(prices.at));
    gs.appendChild(el('span','prfold__t',tw(stamped?'pr.asAt':'pr.week',{d:Dd(pricesAt,prices.at), w:prices.week&&prices.week.label||''})+' '+tw('pr.extra')));
    gs.appendChild(ambIcon('chevron','amb-icon--sm amb-disclose__mark'));
    gb.appendChild(pLine((tapTo?tw('pr.tap')+' ':'')+tw('pr.goods',{deliv:Wk('deliv')})));
    if(prices.since) gb.appendChild(pLine(tw('pr.since',{m:Dd(monthOf,prices.since)})));
    gf.appendChild(gs); gf.appendChild(gb); pPrices.appendChild(gf);
    /* the prices stay as they are, and their credit is said once, here */
    var crl=pNote('','prCredit'); crl.hidden=true; pPrices.appendChild(crl); creditDraw();
    var pw=el('div','pway'); pw.id='pWay'; pPrices.appendChild(pw); wayDraw();
    if(tapTo){ var bl=pNote(limitLine(),'bkLim',true); bl.hidden=true; pPrices.appendChild(bl); }
    /* S7 7.2: the books stand in a grid, two across from 960px (the system's own width for two columns) */
    var grid=el('div','pgrid'); pPrices.appendChild(grid);
    sold().forEach(function(p){
      var pane=el('div','pane amb-pane');
      /* C21: a board's mark is an h2 under the place's h1, never an h3 with nothing between */
      var h3=pmarkHead('h2',p.product);
      /* THE LEVEL IS NOT ON PRICES: a customer sees no level at all, in words or in a mark. The name
       still travels inside the sealed list, and nothing here reads it. A pane is its mark and its sizes. */
      /* the price stands beside the mark (stepBox fills it), so a card is read from its top line */
      var top=el('div','ptop'); top.appendChild(h3); pane.appendChild(top); supplyMark(h3,pane,p); supPanes[p.product]=pane;
      /* PLAN VERSION 9: the units are chosen here, on the book's stepper; its sizes stand one fold under it, each a tap that sets the stepper.
         Where nothing is ordered from here (his read-only view, the overdue gate) the sizes are the plain list, as before */
      if(tapTo) stepBox(p,pane);
      var L=hList(p.sizes.map(function(r){
        var row=hRow({tag:tapTo?'button':'div', attrs:tapTo?{'data-q':String(r.q),'aria-pressed':'false'}:null, title:unitsOf(r.q,p.unit), amount:rm(r.price)});
        row.classList.add('szrow');
        if(tapTo) row.addEventListener('click',function(){ stepTo(p.product,+r.q,true); });
        return row;
      }));
      if(tapTo&&stPanes[p.product]){
        /* the sizes are the system's fold, each size a row to tap */
        L.classList.add('amb-list--full');
        var fd=el('details','amb-disclose amb-disclose--fold sfold'), sm=el('summary','amb-disclose__head'), bd=el('div','amb-disclose__body');
        sm.appendChild(el('h3','amb-disclose__title',tw('st.sizes'))); sm.appendChild(ambIcon('chevron','amb-icon--sm amb-disclose__mark'));
        bd.appendChild(L); fd.appendChild(sm); fd.appendChild(bd); pane.appendChild(fd); stepPatch(p.product,false);
      } else pane.appendChild(L);
      grid.appendChild(pane);
    });
    /* a product with no tier set is not priced, and says so */
    soon.forEach(function(p){
      var pane=el('div','pane amb-pane');
      pane.appendChild(pmarkHead('h2',p.product));
      pane.appendChild(el('p','amb-muted sub2',tw('pr.soon')));
      grid.appendChild(pane);
    });
    bsPatch();
  }

  /* THE WAY ON PRICES, "Delivering to {place}" or "Collecting", with Change opening the sheet at How it reaches you. Patched
   in place (a sheet closed, the orders read again), never by drawing the list again. None with no way yet, and no Change where nothing is
   ordered from here (the owner's read-only view, the overdue gate). One setting row of the system's Settings, opening the sheet where it is tapped */
  function wayDraw(){
    var pw=document.getElementById('pWay'); if(!pw) return;
    var w=wayNow(), tapTo=!ro()&&!hold;
    pw.textContent=''; pw.hidden=!w; if(!w) return;
    var pl=w.place.trim(), words=w.mode==='deliver'?(pl?tw('pr.wayDeliv',{p:pl}):tw('pr.wayDelivNone')):tw('pr.wayColl');
    var st=el('div','amb-settings'), ul=el('ul','amb-settings__list'), li=el('li'), row=el(tapTo?'button':'div','amb-setting');
    if(tapTo){ row.type='button'; row.id='pWayGo'; }
    row.appendChild(el('span','amb-setting__name pway__t',words));
    if(tapTo){
      row.appendChild(el('span','amb-setting__value',tw('pr.wayChange'))); row.appendChild(ambIcon('next','amb-icon--sm'));
      row.addEventListener('click',function(){ pickBasket(); sheetOpen(null,null,row);
        var m=osh&&osh.box.querySelector('[data-k^="mode:"][aria-pressed="true"]'); if(m) try{ m.focus({preventScroll:true}); }catch(e){} });
    }
    li.appendChild(row); ul.appendChild(li); st.appendChild(ul); pw.appendChild(st);
  }
  /* COUNTER BATCH B: THE BASKET. A + beside each size adds it to what they will order of that mark, and taps
     on one mark SUM into one line, priced at the summed amount's own figure off the list: two taps on 5 units are 10 units at the 10-unit
     figure, never twice the 5. It is page memory alone (draft.bk, product to amount; draft.bkTaps, the taps a size, kept only while they add
     up to the line), lost on a reload and at sign-out. A + greys where the sum has no price (past the grid, off a board) and, with five
     orders open, every + greys and the limit is said: a basket is one sheet and counts once. Minus never refuses. A tap patches the controls,
     the line and the bar where they stand, so focus stays. The page prices nothing: every figure is priceAt over the sealed list. */
  var bsPanes=[], supPanes={}, stPanes={};
  function bsOf(p){ var b=draft.bk||{}; return Object.prototype.hasOwnProperty.call(b,p)?+b[p]:0; }
  function bsTapsOf(p){ var t=(draft.bkTaps||{})[p]||{}, s=0, k=Object.keys(t); k.forEach(function(q){ s+=(+q)*t[q]; }); return k.length&&Math.abs(s-bsOf(p))<1e-6?t:null; }
  function bsSet(p,amt){ draft.bk=draft.bk||{}; if(amt>1e-9) draft.bk[p]=String(+amt.toFixed(6)); else { delete draft.bk[p]; if(draft.bkTaps) delete draft.bkTaps[p]; } }
  function bsDrop(p){ bsSet(p,0); }
  function bsOn(){ return !ro()&&!hold&&!hidePrices; }
  /* the controls a size, the line a pane and the limit, patched in place */
  function bsPatch(){
    var lim=document.getElementById('bkLim'); if(lim) lim.hidden=!(bsOn()&&openN()>=OMAX);
    bsPanes.forEach(function(B){
      var p=B.P.product, a=bsOf(p), t=bsTapsOf(p), N=B.node; N.textContent=''; N.hidden=!(a>0)||!bsOn(); if(N.hidden) return;
      var parts=t?Object.keys(t).sort(function(x,y){ return +y-(+x); }).reduce(function(s,q){ for(var i=0;i<t[q];i++) s.push(String(+q)); return s; },[]):[];
      N.appendChild(el('span','bkline__t',parts.length>1?tw('bk.inTaps',{q:unitsOf(a,B.P.unit), t:parts.join(' + ')}):tw('bk.in',{q:unitsOf(a,B.P.unit)})));
      if(priceAt(B.P,a)==null&&!overMax(B.P,a)){ var g=gridOf(B.P); N.appendChild(el('span','amb-field__hint',g&&a>g.max?tw('bk.over',{m:g.max}):g?offWhy(g,a):tw('bk.noPrice'))); }
      var rb=el('button','amb-pill amb-pill--quiet amb-pill--sm bkline__out',tw('bk.remove')); rb.type='button'; rb.setAttribute('data-bkout','');
      rb.appendChild(el('span','sr',' '+pshape(p)));
      rb.addEventListener('click',function(){ bsDrop(p); bsPatch(); var S=stPanes[p]; if(S) try{ S.val.focus({preventScroll:true}); }catch(e){} });
      N.appendChild(rb);
    });
    Object.keys(stPanes).forEach(function(k){ stepPatch(k,false); });
    bsBarDraw();
  }
  /* THE BAR: how many lines, the goods at the list's figures added as the sheet's foot adds them, delivery left to his confirmation, and
     Review. Under 1080px a foot sticking above the App bar (the pay foot's pattern), from 1080px a card at the foot of the list's column.
     Review is grey while a line has no price; it copies the priced lines into the sheet and opens its check */
  function bsLines(){ var out=[]; sold().forEach(function(P){ var a=bsOf(P.product), t=a>0?priceAt(P,a):null; if(a>0) out.push({P:P, a:a, t:t, over:t==null&&overMax(P,a)}); }); return out; }
  function bsBarDraw(){
    var bar=document.getElementById('bkBar');
    if(!bar){ if(!pPrices.querySelector('.pgrid')) return; bar=el('div','bkbar'); bar.id='bkBar'; pPrices.appendChild(bar); }
    var ls=bsOn()?bsLines():[], fo=document.activeElement, had=!!fo&&bar.contains(fo);
    bar.textContent=''; bar.hidden=!ls.length; if(!ls.length) return;
    var sum=0, open=ls.some(function(x){ return x.t==null&&!x.over; }); ls.forEach(function(x){ if(x.t!=null) sum+=x.t; });
    var w=wayNow();
    var bco=creditOff(+sum.toFixed(2));
    var st=hStat(tw(ls.length===1?'bk.lines1':'bk.linesN',{n:ls.length}),rm(+sum.toFixed(2)));
    st.appendChild(el('span','amb-stat__label',bco.any?tw('sh.creditOff',{c:rm(bco.c), p:rm(bco.pay)}):tw(w&&w.mode==='deliver'?'sh.plusDeliv':'sh.toCollect')));
    bar.appendChild(st);
    var ft=el('div','amb-foot'), go=el('button','amb-pill amb-pill--block',tw('bk.go')); go.type='button'; go.id='bkGo'; go.disabled=open;
    go.addEventListener('click',function(){ bsReview(go); });
    ft.appendChild(go); bar.appendChild(ft);
    if(had) try{ go.focus({preventScroll:true}); }catch(e){}
  }
  function bsReview(go){
    var ls=bsLines(); if(!ls.length||ls.some(function(x){ return x.t==null&&!x.over; })||ro()||hold||!lapse.hidden) return;
    pickBasket(); draft.sheetKeep=''; draft.amend=''; draft.pool='';
    sheetOpen(null,null,go);
    if(osh&&draft.step==='form'&&!formWhy()) reviewSheet();
  }
  /* PLAN VERSION 8: ORDER IS WHERE EVERY ORDER STARTS. Orders' New order, Home's start tiles and their
     Collect and Deliver land on Order (Prices renamed), at the tile's book with its size in view; nothing is put in the basket for them */
  function goOrder(product,q){
    placeShow('prices',true); wayDraw();
    var pn=product&&supPanes[product]; if(!pn) return;
    if(pn.scrollIntoView) pn.scrollIntoView({block:'start'});
    var S=stPanes[product]; if(!S) return;
    if(q!=null&&stepIx(S,+q)>=0) stepTo(product,+q,false);
    try{ S.val.focus({preventScroll:true}); }catch(e){}
  }
  /* A STEPPER A BOOK. Minus and plus walk the book's own sealed sizes, the ones the
   Worker takes (stepWalk: every point of the grid that sizeOk keeps and the list prices, then every board size), the figure beside it the
   list's own (priceAt); the page prices nothing. On a grid walked freely (no only, no multiples) the figure is a tap to type any size, and
   past the grid's top a size is an ask, as a typed size is. It starts at the basket's line, else their usual, else the smallest;
   Add puts that amount in the basket, setting the line, never adding to it. A step is said aloud, the units and the figure */
  function stepWalk(P){ var g=gridOf(P), out=[];
    if(g) for(var i=0;i<g.p.length;i++){ var q=+(g.min+i*g.step).toFixed(6); if(typeof g.p[i]==='number'&&sizeOk(g,q)) out.push(q); }
    (P.sizes||[]).forEach(function(z){ if(!out.some(function(x){ return Math.abs(x-(+z.q))<1e-6; })) out.push(+z.q); });
    return out.sort(function(a,b){ return a-b; }); }
  function stepTyped(P){ var g=gridOf(P); return !!g&&!(g.only&&g.only.length)&&!(g.multiples&&g.multiples.length); }
  function stepIx(S,q){ for(var i=0;i<S.W.length;i++) if(Math.abs(S.W[i]-q)<1e-6) return i; return -1; }
  function stepOk(P,q){ return q>0&&(priceAt(P,q)!=null||overMax(P,q)); }
  function stepStart(P,W){ var b=bsOf(P.product); if(b>0&&stepOk(P,b)) return b;
    var U=oUsual(); if(U&&U.product===P.product&&W.some(function(x){ return Math.abs(x-(+U.q))<1e-6; })) return +U.q;
    return W[0]; }
  function stepBox(P,pane){
    var W=stepWalk(P), k=P.product; if(!W.length) return;
    draft.stq=draft.stq||{}; if(!stepOk(P,+draft.stq[k])) draft.stq[k]=stepStart(P,W);
    var S={P:P, W:W, pane:pane}, w=pshape(k), typed=stepTyped(P), id='stv'+(stN++), g0=gridOf(P);
    /* the system's Stepper over values (data-amb-values): its script walks the list the page supplies and fires change; a typed size
       (a grid walked freely) is typed into the same field and read on change, and a grid with only or multiples is walked and never typed (the field is read only) */
    var f=el('div','amb-field'), lb=el('label','amb-field__label amb-vh',tw(typed?'st.typeIn':'st.how',{w:w})); lb.htmlFor=id; f.appendChild(lb);
    var g=el('div','amb-stepper');
    S.less=el('button','amb-circle amb-circle--lg'); S.less.type='button'; S.less.setAttribute('data-st','less'); S.less.setAttribute('data-amb-step','-1');
    S.less.setAttribute('aria-label',tw('st.less',{w:w})); S.less.appendChild(ambIcon('minus'));
    S.more=el('button','amb-circle amb-circle--lg'); S.more.type='button'; S.more.setAttribute('data-st','more'); S.more.setAttribute('data-amb-step','1');
    S.more.setAttribute('aria-label',tw('st.more',{w:w})); S.more.appendChild(ambIcon('plus'));
    S.val=el('input','amb-input'); S.val.id=id; S.val.type='number'; S.val.step='any'; S.val.min=String(W[0]); S.val.setAttribute('data-st','val');
    S.val.setAttribute('data-amb-values',W.join(' ')); S.val.autocomplete='off'; S.val.readOnly=!typed;
    S.val.setAttribute('inputmode',g0&&g0.step%1===0&&g0.min%1===0?'numeric':'decimal');
    g.appendChild(S.less); g.appendChild(S.val); g.appendChild(S.more); f.appendChild(g);
    S.q=el('span','amb-field__hint'); S.q.setAttribute('data-st','q');
    S.why=el('p','amb-field__error'); S.why.setAttribute('role','alert'); S.why.hidden=true;
    S.say=el('p','amb-vh'); S.say.setAttribute('aria-live','polite'); pane.appendChild(S.say);
    var row=el('div','strow'); S.fig=el('span','stfig'); S.usual=el('span','amb-chip',tw('sh.usual'));
    S.add=el('button','amb-pill amb-pill--sm stadd'); S.add.type='button'; S.add.setAttribute('data-st','add');
    /* the figure and the size it is for head the card, the stepper and Add its one row */
    var pf=el('div','pfig'), pq=el('div','pfig__q'); pq.appendChild(S.q); pq.appendChild(S.usual); pf.appendChild(S.fig); pf.appendChild(pq);
    pane.querySelector('.ptop').appendChild(pf);
    row.appendChild(f); row.appendChild(S.add); pane.appendChild(row); pane.appendChild(S.why);
    S.val.addEventListener('change',function(){ stepFrom(k); });
    S.add.addEventListener('click',function(){ stepAdd(k); });
    var bkl=el('div','bkline'); bkl.hidden=true; pane.appendChild(bkl); bsPanes.push({P:P, node:bkl});
    stPanes[k]=S;
  }
  /* a size the field now holds, from the script's step or from typing: one the walk takes is set; one it does not is refused with why, in one sentence, and the field goes back */
  function stepFrom(k){
    var S=stPanes[k]; if(!S||!bsOn()) return;
    var P=S.P, g=gridOf(P), v=String(S.val.value||'').trim(), q=+v, was=+draft.stq[k];
    if(v===''){ S.val.value=String(was); return; }
    if(Math.abs(q-was)<1e-9) return;
    if(q>0&&stepOk(P,q)){ stepTo(k,+q.toFixed(6),false); return; }
    S.val.value=String(was);
    S.why.textContent=!(q>0)?tw('bk.noPrice'):q>ASK_CAP?tw('st.cap',{m:ASK_CAP}):g?sentence(offWhy(g,q)):tw('bk.noPrice'); S.why.hidden=false;
  }
  function stepTo(k,q,focus){
    var S=stPanes[k]; if(!S) return;
    draft.stq[k]=+q; (draft.stTouch=draft.stTouch||{})[k]=1; S.why.hidden=true; stepPatch(k,true);
    if(focus) try{ S.val.focus({preventScroll:true}); }catch(e){}
  }
  function stepPatch(k,say){
    var S=stPanes[k]; if(!S) return;
    draft.stq=draft.stq||{};   /* a sign-out empties draft before the panes are drawn again */
    /* untouched, it follows the basket and their usual, which the orders read after the list may only now know */
    if(!(draft.stTouch&&draft.stTouch[k])) draft.stq[k]=stepStart(S.P,S.W);
    var P=S.P, q=+draft.stq[k], i=stepIx(S,q), t=priceAt(P,q), over=t==null&&overMax(P,q), b=bsOf(k), u=unitsOf(q,P.unit);
    S.q.textContent=u;
    if(document.activeElement!==S.val||+S.val.value!==q) S.val.value=String(q);
    S.val.disabled=!bsOn();
    S.less.disabled=!bsOn()||i===0||(i<0&&!S.W.some(function(x){ return x<q; }));
    S.more.disabled=!bsOn()||i<0&&!S.W.some(function(x){ return x>q; })||i===S.W.length-1;
    S.fig.textContent=t!=null?rm(t):over?tw('st.ask'):'';
    var U=oUsual(); S.usual.hidden=!(U&&U.product===k&&Math.abs(+U.q-q)<1e-6);
    var inB=b>0, same=inB&&Math.abs(b-q)<1e-6;
    S.add.textContent=tw(!inB?'st.add':same?'st.in':'st.update');
    S.add.disabled=same||!bsOn()||(t==null&&!over);
    [].forEach.call(S.pane.querySelectorAll('.szrow[data-q]'),function(r){ var on=Math.abs(+r.getAttribute('data-q')-q)<1e-6; r.setAttribute('aria-pressed',String(on)); if(on) r.setAttribute('aria-current','true'); else r.removeAttribute('aria-current'); });
    if(say) S.say.textContent=u+', '+(t!=null?rm(t):tw('st.ask'));
  }
  function stepAdd(k){
    var S=stPanes[k]; if(!S||!bsOn()) return;
    var q=+draft.stq[k]; if(!stepOk(S.P,q)) return;
    /* at the limit a new line opens the sheet's limit step, the open orders each with its Cancel, as a size tapped did */
    if(!(bsOf(k)>0)&&openN()>=OMAX){ sheetOpen(k,q,S.add); return; }
    bsSet(k,q); if(draft.bkTaps) delete draft.bkTaps[k];
    bsPatch();
    S.say.textContent=tw('bk.in',{q:unitsOf(q,S.P.unit)});
    try{ S.val.focus({preventScroll:true}); }catch(e){}
  }
  /* the basket's priced lines as the sheet's, or none: the sheet never holds a size the page did not choose */
  function pickBasket(){
    var ls=bsOn()?bsLines().filter(function(x){ return x.t!=null||x.over; }):[];
    draft.pick={}; ls.forEach(function(x){ draft.pick[x.P.product]=String(x.a); });
    draft.src=ls.length?'basket':'';
  }
  /* A NEW ORDER'S SHEET KEEPS THE WAY, THE PLACE, WHEN, THE NOTE AND THE CHECK: its lines are listed, each its mark, its size and its figure,
     and the units change on Order. With no line it sets the way alone */
  function sheetLines(B){
    var qs=quotes();
    if(!qs.length){ B.appendChild(el('p','amb-muted',tw('sh.wayOnly'))); return; }
    var L=hList(qs.map(function(x){ return hRow({tag:'div', thumb:markThumb(x.p.product,'md'), title:bookTitle(x.p.product,x.q,x.p.unit), amount:x.over?'':rm(x.total)}); }));
    L.setAttribute('data-sheet-lines','');
    B.appendChild(L);
    if(!(actMsg&&actMsg.direct)) B.appendChild(el('p','amb-field__hint',tw('sh.unitsOn')));
  }
  /* the sheet opened from the basket writes what changes in it back, so the two never differ; a tally that no longer adds up is dropped */
  function bsFromPick(){
    if(draft.src!=='basket') return;
    var nb={}; Object.keys(draft.pick||{}).forEach(function(k){ nb[k]=String(draft.pick[k]); });
    Object.keys(draft.bk||{}).forEach(function(k){ if(!(k in nb)) bsDrop(k); });
    Object.keys(nb).forEach(function(k){ bsSet(k,+nb[k]); });
    bsPatch();
  }
  /* ---- ORDER: the form, then every order and where it stands ---- */
  /* S1 1.4: A DROPPED REQUEST ANSWERS LIKE A REFUSAL, IN WORDS. It threw, so Place stayed
     busy and Send stayed grey for good; now every caller clears its busy state and shows this beside the
     control it came from. */
  /* what can be ordered is a product with a priced size. The list sends none without one now, and an
     older sealed list still can: its first size was read unguarded, and the throw blanked the whole tab. */
  function sold(){ return ((prices&&prices.products)||[]).filter(function(x){ return x.sizes&&x.sizes.length; }); }
  /* AN ORDER FOR A FRIEND MAY CARRY ITS OWN FIGURES. A sealed list may carry, beside a
     product's own sizes and grid, the figures for a friend (friend: {sizes, grid}); most lists have no such key. A sheet whose order
     is for a friend reads those, as a view of the entry, and still reads figures off the list: nothing is calculated here, and the
     Prices page, the steppers and the bar stay his own. Chosen "me", or not yet chosen, or a list with no friend block: his own. */
  function forWho(P,ff){
    var F=ff&&P&&P.friend;
    return F&&F.sizes&&F.sizes.length?Object.assign({},P,{sizes:F.sizes, grid:F.grid||null}):P;
  }
  function ffNow(){ return !!(assoc&&draft.forFriend); }
  function soldFor(ff){ return sold().map(function(P){ return forWho(P,ff); }); }
  /* ANY AMOUNT AT ITS AUTOMATIC PRICE. A product's grid (from min in steps to max, a price a point, sealed with
     the list) prices any amount on it; a board size off the grid reads its own row. The page calculates nothing: every
     figure is read off the list, and past the grid's max there is no price, only Negotiate. */
  function gridOf(P){ var g=P&&P.grid; return g&&g.step>0&&g.p&&g.p.length?g:null; }
  function sizeOk(g,q){ if(g.only&&g.only.length&&+q<=g.max+1e-9&&!g.only.some(function(x){ return Math.abs(x-(+q))<1e-6; })) return false;
    return !g.multiples||!g.multiples.length||g.multiples.some(function(m){ return m>0&&Math.abs(+q/m-Math.round(+q/m))<1e-6; }); }
  function gridIx(g,q){ var i=Math.round((+q-g.min)/g.step); return i>=0&&i<g.p.length&&Math.abs(g.min+i*g.step-(+q))<1e-6&&sizeOk(g,q)?i:-1; }
  function priceAt(P,q){ if(!P||q==null||!(+q>0)) return null;
    var g=gridOf(P), i=g?gridIx(g,q):-1; if(i>=0&&typeof g.p[i]==='number') return g.p[i];
    var z=(P.sizes||[]).filter(function(x){ return String(x.q)===String(q); })[0]; return z?z.price:null; }
  var ASK_CAP=1000;   /* the Worker's own limit on a size (checkPlacement) */
  /* past the max a size is still a whole number of steps from min (the Worker's onStep with past), so Negotiate never takes an off-step size */
  function overMax(P,q){ var g=gridOf(P), k=g?(+q-g.min)/g.step:0; return !!g&&+q>g.max+1e-9&&+q<=ASK_CAP&&Math.abs(k-Math.round(k))<1e-6&&sizeOk(g,q); }
  /* what the page says where nothing can be ordered: a list with nothing priced, or no list at all */
  function noOrderLine(){ return tw(prices&&(prices.soon&&prices.soon.length||prices.products&&prices.products.length)?'ord.opensSet':'ord.opensList'); }
  async function api(path, body, method){
    var send=function(){ return fetch(path,{method:method||(body?'POST':'GET'), cache:'no-store',
        headers:Object.assign({'X-Stmt-Session-Token':session,'X-Stmt-Can':'3'}, body?{'content-type':'application/json'}:{}),
        body:body?JSON.stringify(body):undefined}); };
    var r;
    try{ r=await send(); }catch(e){ return {status:0, body:{ok:false, said:'x.notSent', lost:true}}; }
    /* S3 3.5: a lapse reopens from the remembered phone and the request goes again, once */
    if(r.status===401&&session&&await reopen()){
      try{ r=await send(); }catch(e){ return {status:0, body:{ok:false, said:'x.notSent', lost:true}}; }
    }
    /* ONE LAPSE, ONE VOICE. The Sheet and the bar say it; beside the tapped control each
     caller says whatever the answer's error is, which is a pointer to them */
    if(r.status===401&&session){ lapsed(); return {status:401, body:keptMine()?{ok:false, said:'x.notSent', lost:true}:{ok:false, said:'lapse.notSent'}}; }
    var j=null; try{ j=await r.json(); }catch(e){}
    /* put under his maintenance switch while this page is
       open, it never reloads and draws nothing. The Worker's maint: true on the account read and its poll (stampRead) makes the page's controls
       do nothing (maintSet) and its absence gives them back; a write that got there first is refused with the code maint, which does the same. */
    if(j&&j.code==='maint'){ maintSet(true); return {status:503, body:{ok:false, said:'x.later'}}; }
    /* put under MAINTENANCE_UNTIL, the complete block, while this page is open, it opens again on the maintenance page, which says when it is back */
    /* once a minute at most, and only when that is kept, so a page the edge still serves open never reloads in a loop */
    if(r.status===503&&j&&j.error==='maintenance'){
      var mr=0, kept=false; try{ mr=+sessionStorage.getItem('salt-maint-reload')||0; }catch(e){}
      if(Date.now()-mr>60000){ try{ sessionStorage.setItem('salt-maint-reload', String(Date.now())); kept=true; }catch(e){} if(kept) location.reload(); }
      return {status:503, body:{ok:false, said:'x.later'}};
    }
    if(j&&j.ok&&(path==='/account'||path==='/account/stamp')) maintSet(j.maint===true);
    return {status:r.status, body:busyOr(r.status,j)||{}};
  }
  /* one id a review and one a payment, sent with the tap, so a retry of that tap is recorded once */
  function mintRid(){ var a=crypto.getRandomValues(new Uint8Array(16)), s=''; for(var i=0;i<a.length;i++) s+=(a[i]<16?'0':'')+a[i].toString(16); return s; }
  /* S10 10.4: AND ONE FOR EVERY OTHER MOVE, a withdrawal, a line and a rail. An id stays with the move it was
     minted for (the same line, the same rail), so a retry of that tap is the same event and is recorded once;
     it is dropped when the move is recorded, and anything else is a new move with a new id. */
  var rids={};
  function ridFor(key,what){ var r=rids[key]; if(!r||r.what!==what){ r=rids[key]={id:mintRid(),what:what}; } return r.id; }
  function ridDone(key){ delete rids[key]; }
  /* V4b: the sheet takes every product on their list, a size of each they want; draft.pick
     is product to size, and these are its lines in the list's order, each priced off the list */
  function quotes(){
    var out=[];
    var ffq=ffNow();
    ((prices&&prices.products)||[]).forEach(function(p0){
      var p=forWho(p0,ffq), q=draft.pick&&Object.prototype.hasOwnProperty.call(draft.pick,p.product)?draft.pick[p.product]:null;
      if(q==null||!p.sizes) return;
      var t=priceAt(p,q);
      if(t!=null) out.push({p:p, q:+q, total:t, unit:+(t/q).toFixed(2)});
      else if(overMax(p,q)) out.push({p:p, q:+q, total:0, unit:0, over:true});   /* past the grid: Negotiate alone */
    });
    return out;
  }
  function picked(){ return !!draft.pick&&Object.keys(draft.pick).length>0; }
  /* V5b2: LIKELY PAID IN ADVANCE, the page's forecast of what the desk decides at Accept
     (src/orders.js advanceOf): what they owe at once, the sealed To pay now and Coming up with their agreed orders not
     yet on it, and the sheet's lines at their goods, over the ceiling sealed with the list. One verdict a sheet. It is a
     forecast: nothing is sent at Place, and the desk's verdict is the order's. */
  function ceilingRM(){ return prices&&typeof prices.ceiling==='number'?prices.ceiling:null; }
  /* THEIR CREDIT, every open refund of theirs as the list was sealed, less the credit an order of
     theirs carries that the sealed figure does not hold yet (its row not among the sealed rows that spent some). Never under nought */
  function creditNow(){
    var c=prices&&typeof prices.credit==='number'?prices.credit:0, rows=((prices&&prices.creditRows)||[]).slice();
    orders.forEach(function(o){ if(!(+o.credit>0.004)||o.status==='cancelled'||o.status==='declined') return;
      var i=-1; rows.some(function(r,j){ if(r.d===o.rowOn&&r.p===(o.product||'salt')&&Math.abs((+r.rm||0)-(+o.credit))<0.005){ i=j; return true; } return false; });
      if(i>=0) rows.splice(i,1); else c-=+o.credit; });
    return Math.max(0,+c.toFixed(2));
  }
  /* the line on Prices, drawn again when the orders are read, since an order's credit may not be in the sealed figure yet */
  function creditDraw(){ var e=document.getElementById('prCredit'); if(!e) return; var c=creditNow(); e.hidden=!(c>0.004); var sp=e.querySelector('span'); if(sp) sp.textContent=c>0.004?tw('pr.credit',{rm:rm(c)}):''; }
  function creditOff(sum){ var c=creditNow(); return {c:Math.min(c,sum), pay:Math.max(0,+(sum-c).toFixed(2)), any:c>0.004}; }
  /* an agreed order is on the statement once a sealed part is its row: to pay now by its day, side and whole (as nowOf
     matches), coming up by its day, side and product. Accepted and not yet published, it is counted from the order */
  function onStatement(o){
    var P=payDue||{}, w=+((+o.total||0)+(+o.delivery||0)).toFixed(2), f=!!o.forFriend;
    if(!o.rowOn) return false;
    return ((P.now&&P.now.parts)||[]).some(function(p){ return p.date===o.rowOn&&!!p.resale===f&&Math.abs((+p.whole||0)-w)<0.005; })
      ||((P.coming&&P.coming.parts)||[]).some(function(p){ return p.date===o.rowOn&&!!p.resale===f&&p.product===o.product; });
  }
  function owedAll(){
    var P=payDue||{}, t=(P.now?+P.now.rm||0:0)+(P.coming?+P.coming.rm||0:0);
    orders.forEach(function(o){ if((o.status==='acknowledged'||o.status==='ready')&&!onStatement(o)) t+=Math.max(0,(+o.total||0)+(+o.delivery||0)-(+o.paid||0)-(+o.credit||0)); });
    return +t.toFixed(2);
  }
  function advanceLikely(goods){ var c=ceilingRM(); if(c==null||!goods.length) return false;
    return owedAll()+goods.reduce(function(a,x){ return a+(+x||0); },0)>c+0.004; }
  /* ==== THE ORDER IS A SHEET (S4 4.3; the Counter's redesign, his "all recommended" of that day) ====
     The order form was a pane at the head of the Order tab, filled field by field and reviewed in a second pane under
     it. It is a task laid over the page now, the system's Sheet: the product as its mark, the sizes as Option tiles
     carrying their prices with the size they order most tagged your usual, the way and the place as last time, a line
     folded away until it is wanted, and the total with Review in the foot, in reach of the thumb. Review turns the
     sheet into the check, which draws what will be sent from one frozen copy, so nothing on it can differ from what
     Place sends. Built from the page's own nodes at the root of the body, because a fixed element inside a glass card
     is held by the card's blur; Escape, the scrim and the close control all close it, except while Place is on its way,
     and focus goes back to what opened it. */
  /* the open sheet, or null. Not "sheet": the owner's script, spliced into this closure on his route, keeps its account list under that name */
  var osh=null;
  var OMAX=__MAX_OPEN__, OPEN_ST=__OPEN_STATES__, WANT_DAYS=__WANT_DAYS__;
  function oLive(){ return orders.filter(function(o){ return OPEN_ST.indexOf(o.status)>=0; }); }
  /* V4b: a sheet counts once, as the Worker counts it (stmt/orders.js, openCount) */
  function openN(){ var k={}; oLive().forEach(function(o){ k[o.sheet||o.id]=1; }); return Object.keys(k).length; }
  /* the size they order most, read off their own orders on this page; the later order breaks a tie */
  function oUsual(){
    var n={}, best=null;
    orders.slice().sort(function(a,b){ return String(a.at).localeCompare(String(b.at)); }).forEach(function(o){
      var k=o.product+'|'+o.qty; n[k]=(n[k]||0)+1; if(!best||n[k]>=n[best]) best=k;
    });
    if(!best) return null;
    var i=best.indexOf('|'); return {product:best.slice(0,i), q:best.slice(i+1)};
  }
  function oLatest(pick){ var l=null; orders.forEach(function(o){ if(pick(o)&&(!l||String(o.at)>String(l.at))) l=o; }); return l; }
  /* COUNTER BATCH B: THE WAY AND THE PLACE THE NEXT SHEET OPENS ON, one read for the sheet and the line on
     Prices, so the two never differ: what was chosen in a sheet on this page, else the newest order's. It writes nothing; with no order
     and nothing chosen there is no way yet, and Prices draws no line */
  function wayNow(){
    if(draft.mode!=='collect'&&draft.mode!=='deliver') return null;
    return {mode:draft.mode, place:draft.place!=null?String(draft.place):''};
  }
  function oSoldHas(p,q,ff){ var P=soldFor(!!ff).filter(function(x){ return x.product===p; })[0];
    return !!P&&(q==null||priceAt(P,q)!=null); }
  /* a size the sheet may hold: priced, or past the grid's max for a price to be asked */
  function oCanPick(p,q,ff){ if(ff===undefined) ff=ffNow(); var P=soldFor(ff).filter(function(x){ return x.product===p; })[0]; return oSoldHas(p,q,ff)||!!P&&overMax(P,q); }
  /* a sheet of the system: a native dialog carrying the Counter's mood, named by its title; shown modal, or open where the browser has no modal. A tap on the
     scrim (the dialog's own box, outside what it holds) and Escape are the page's own dismissal, never the script's close, so a sheet that must wait can */
  /* the account's own Sheets are native dialogs the page's HTML carries (ambSheet), put up and away here: hidden stays the
     page's word for shut (what the back-stack, behind() and the lapse read), the dialog's own scrim and Escape go to the page's dismissal as sheetShow's do */
  function sheetWire(d,dismiss){
    d.addEventListener('click',function(ev){
      if(ev.target!==d) return;
      ev.stopPropagation();
      var r=d.getBoundingClientRect();
      if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom) dismiss();
    });
    /* a sheet the browser asks to shut after an Escape that only shut an open line (ambient.js answers that ask first) stays */
    d.addEventListener('cancel',function(ev){ var stay=ev.defaultPrevented; ev.preventDefault(); if(!stay) dismiss(); });
  }
  function sheetUp(d){ d.hidden=false; try{ if(d.showModal) d.showModal(); else d.setAttribute('open',''); }catch(e){ d.setAttribute('open',''); } }
  function sheetDown(d){ try{ if(d.close) d.close(); else d.removeAttribute('open'); }catch(e){ d.removeAttribute('open'); } d.hidden=true; }
  function sheetNode(id,cls,titleId){
    var d=el('dialog','amb-sheet'+(cls?' '+cls:'')); d.id=id; d.setAttribute('role','dialog'); d.setAttribute('aria-modal','true');
    d.setAttribute('aria-labelledby',titleId); d.tabIndex=-1; return d;
  }
  function sheetShow(d,dismiss){
    d.addEventListener('click',function(ev){
      if(ev.target!==d) return;
      ev.stopPropagation();
      var r=d.getBoundingClientRect();
      if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom) dismiss();
    });
    d.addEventListener('cancel',function(ev){ ev.preventDefault(); dismiss(); });
    document.body.appendChild(d);
    try{ if(d.showModal) d.showModal(); else d.setAttribute('open',''); }catch(e){ d.setAttribute('open',''); }
  }
  function sheetOpen(product,q,opener,amend,pool,againOf){
    var sp=startPlace; startPlace='';   /* spent before any early return, so a tap the lapse sheet stopped carries no place into a later sheet */
    draft.byHour=false; draft.slotDay='';
    draft.asap=!!(amend&&amend.mode==='deliver'&&!amend.slot);   /* a delivery's time is never preset (his word of 1 Jan 2027): only a change of one shows what it has */
    draft.now=false; draft.on=''; draft.buyer='';   /* plan version 3 (Fable's review): Handed over and paid now is asked afresh on every sheet; version 4: its day and their customer too */
    if(ro()||hold||!sold().length||!lapse.hidden) return;
    draft.amend=amend?amend.id:'';
    draft.pool=pool||'';   /* a group order is joined from the same sheet: collected, one size, its own request */
    /* the order this is placed again from, for its line of that product; never an amendment's or a group order's */
    draft.againOf=amend||pool?'':againOf&&againOf.id?againOf.id:''; draft.againProd=draft.againOf?againOf.product:'';
    if(amend){
      draft.mode=amend.mode; draft.place=amend.place||''; draft.placeWas=draft.place;
      draft.forFriend=!!amend.forFriend; draft.say=''; draft.noteOpen=false;
      draft.wantBy=wantOk(amend.wantBy)?amend.wantBy:'';
      draft.when=draft.wantBy?'day':'soon'; draft.sheetKeep='';
      draft.slot=amend.slot||'';
    } else draft.slot='';   /* and a new sheet asks it afresh, an hour as ASAP */
    /* the exact spot is asked afresh on every sheet and kept nowhere; an amendment keeps the order's own */
    draft.pin=null; draft.pinMsg=''; draft.pinPlace=''; draft.pinQ=''; draft.pinPend=false; draft.pinBusy=false; pinTurn++; draft.pinKept=!!(amend&&amend.pinned);
    draft.leave=''; draft.leaveOf='';
    draft.spot=null; draft.spotEdit=null; draft.hereBusy=false; draft.hereMsg=''; draft.hereFail=false; hereTurn++;   /* Counter Batch C: no spot picked on opening */
    draft.startPlace=sp;   /* except the saved spot a To your last place or an Order again names */
    draft.ownSlot=amend&&amend.slot&&amend.slotSpan?{slot:amend.slot, span:amend.slotSpan}:null;
    var U=oUsual();
    if(product&&oSoldHas(product,q,ffNow())){ draft.pick={}; draft.pick[product]=String(q); }
    else {
      /* V4b: what was picked last time stays while the list still sells it; a sheet with nothing on it opens, as before,
         on the product they order most at their usual size, else its first size, else the list's first */
      var K=draft.pick||{}; draft.pick={};
      Object.keys(K).forEach(function(k){ if(oCanPick(k,K[k])) draft.pick[k]=K[k]; });
      if(!picked()&&amend){ var S0=soldFor(ffNow()), P0=(U&&S0.filter(function(x){ return x.product===U.product; })[0])||S0[0];
        draft.pick[P0.product]=String(U&&U.product===P0.product&&oSoldHas(U.product,U.q,ffNow())?U.q:P0.sizes[0].q); }
    }
    /* the way and the place are the last order's, and the hint says so while the place is still that one */
    /* the way and the place are what was chosen on this page for this order (a sheet, Home's
       tiles, Order again), never an earlier order's; Sent forgets both */
    if(draft.place==null){ draft.place=''; draft.placeWas=''; }
    draft.step=!amend&&openN()>=OMAX?'limit':'form'; draft.snote=''; draft.check=null; draft.qSheet=''; draft.qSig='';
    if(!osh){
      /* the sheet is the system's native dialog (head, body, and the foot as a second body under it), opened modal; its own
         scrim, Escape and tap outside go through the page's dismissal, which waits while Place is on its way */
      var box=sheetNode('osheet','osheet','oshT');
      var head=el('div','amb-sheet__head'), body=el('div','amb-sheet__body'), foot=el('div','amb-sheet__foot osheet__foot');
      box.appendChild(head); box.appendChild(body); box.appendChild(foot);
      box.addEventListener('keydown',sheetKeys);
      sheetShow(box,sheetDismiss);
      osh={wrap:box, box:box, head:head, body:body, foot:foot, opener:opener||document.activeElement};
      behind();
      bkOpen('o',sheetDismiss);
      try{ osh.box.focus({preventScroll:true}); }catch(e){}
    }
    sheetDraw();
  }
  /* V4b: A LINE PLACED IS AN ORDER, so leaving a check that has one takes its product off what is picked: reopened, or
     changed, the sheet never offers it again. Changed, the rest go on under the same sheet id; closed, they start afresh. */
  function dropPlaced(keep){
    /* Change twice keeps the sheet it was already keeping; Close lets it go */
    var c=draft.check; if(!keep) draft.sheetKeep='';
    if(!c||!c.lines) return;
    var any=false;
    c.lines.forEach(function(l){ if(l.placed){ any=true; if(draft.pick) delete draft.pick[l.product]; if(draft.src==='basket') bsDrop(l.product); } });
    if(any&&keep) draft.sheetKeep=c.sheet||'';
    /* the line they typed went with the first order placed */
    if(any) draft.say='';
  }
  function sheetClose(){
    if(!osh) return;
    dropPlaced(false);
    var s=osh, sent=draft.step==='sent'; osh=null; draft.step=''; draft.check=null; draft.amend=''; draft.pool=''; draft.src='';
    draft.forFriend=null;   /* who it was for is asked afresh by the next sheet, never carried past this one */
    s.wrap.parentNode.removeChild(s.wrap);
    behind();
    if(actMsg&&(actMsg.direct||sent)){ lockEl.click(); return; }   /* a message's order ends where it began, in the chat (stmt/owner.js); one still choosing its units stays on Shop */
    bkDrop('o');
    wayDraw(); bsPatch();
    /* the basket's Continue is drawn again by bsPatch: focus goes back to the one standing now */
    var op=s.opener; if(op&&!op.isConnected&&op.id&&document.getElementById(op.id)) op=document.getElementById(op.id);
    focusBack(op);
  }
  /* the customer's own ways out (the scrim, Close, Escape) wait while Place is on its way: closed then, the answer had
     nowhere to be drawn, an order landed unsaid or a refusal was dropped, and the same order could be placed again */
  function sheetDismiss(){ if(draft.busy) return false; sheetClose(); }
  /* the sheet keeps focus while it is open: Escape closes it, and Tab wraps at its own first and last controls */
  function sheetKeys(ev){
    if(ev.key==='Escape'){ ev.preventDefault(); ev.stopPropagation(); sheetDismiss(); return; }
    if(ev.key!=='Tab'||!osh) return;
    var all=[].filter.call(osh.box.querySelectorAll('button:not([disabled]),input:not([disabled]),a[href]'),function(x){
      if(x.type==='radio'&&x.name){ var g=[].filter.call(osh.box.querySelectorAll('input[type=radio]'),function(r){ return r.name===x.name; });
        if(x!==(g.filter(function(r){ return r.checked; })[0]||g[0])) return false; }
      return x.getClientRects().length>0; });
    if(!all.length) return;
    var at=document.activeElement;
    if(ev.shiftKey&&(at===all[0]||at===osh.box)){ ev.preventDefault(); all[all.length-1].focus(); }
    else if(!ev.shiftKey&&at===all[all.length-1]){ ev.preventDefault(); all[0].focus(); }
  }
  /* ---- THE PAGE BEHIND A SHEET CANNOT BE REACHED (Phase 7d part 2) ------------------------
     While any Sheet is open, everything else at the root of the body is inert, so a screen reader or a Tab cannot walk the page
     under a modal; the Sheet's own scrim and body stay live. It is read off the DOM every time (a dialog that is aria-modal and
     not hidden is open) and never held as a flag, so no way of closing a Sheet can leave the page shut. Every open calls it, and
     every close calls it before focus goes back, so the control that opened the Sheet can take it; a lapse and a log out reach it
     through the closes they already make (lapsed, lock). A yes or no over the order sheet shuts that sheet too. What it
     shuts it marks (data-behind), so another use of inert is left alone. His page draws Sheets of its own and is left as it was. */
  /* ---- UNDER MAINTENANCE A CUSTOMER ALREADY SIGNED IN IS LEFT IN, CAN CHANGE NOTHING, AND IS TOLD NOTHING (the owner's rule) ----
   The Worker refuses every write of theirs and answers the account read and its poll with maint: true (never to an admin account); the page
   makes every control do nothing and draws no banner, toast, sheet or word. ONE MECHANISM: capture-phase listeners on the document that
   swallow a tap, a key press, a field's change and a form's submit before any control sees them. It is not the inert attribute: Ambient's
   .amb-screen scrolls inside itself, and inert would stop its scrolling, which no listener here touches. It lifts by itself when the field
   is gone (api), and on a lapse or a log out the page is the door's again (maintSet(false)). Log out is a control, so it does nothing too. */
  var MAINT=false;
  function maintSet(on){ MAINT=!!on&&!OWNER; }
  function maintStop(ev){
    if(!MAINT) return;
    if(ev.type==='keydown'&&ev.key!=='Enter'&&ev.key!==' ') return;
    ev.preventDefault(); ev.stopImmediatePropagation();
  }
  ['click','auxclick','dblclick','submit','change','input','beforeinput','keydown'].forEach(function(t){ document.addEventListener(t,maintStop,true); });
  /* a sign-in refused for the switch puts the notice on the door and on the link page, with when it is back */
  function maintNote(back){
    ['doorMaint','linkMaint'].forEach(function(id){
      var n=document.getElementById(id), t=n&&n.querySelector('.mnT');
      if(!n) return;
      if(t&&back) t.textContent=back;
      n.hidden=false;
    });
  }
  function maintBack(b){ return !!b&&b.code==='maint'?(maintNote(b.vars&&b.vars.back),true):false; }
  function behind(){
    if(OWNER) return;
    var open=[].filter.call(document.querySelectorAll('[role=dialog][aria-modal=true]'),function(d){ return !d.hidden; }), keep=[];
    var ask=document.getElementById('ynSheet');
    /* every Sheet is a dialog at the root of the body (a drawn one or a built one), its own backdrop its scrim */
    (ask&&!ask.hidden?[ask]:open).forEach(function(d){ keep.push(d); });
    [].forEach.call(document.body.children,function(c){
      if(c.tagName==='SCRIPT'||c.tagName==='STYLE') return;
      if(open.length&&keep.indexOf(c)<0){ c.setAttribute('inert',''); c.setAttribute('data-behind',''); }
      else if(c.hasAttribute('data-behind')){ c.removeAttribute('inert'); c.removeAttribute('data-behind'); }
    });
  }
  /* ---- ONE ROAD BACK TO THE CONTROL THAT OPENED A SHEET (the stress run: focus fell to the page after Close, Escape or the scrim) ----------
     Every Sheet's close ends here, after behind() has let the page go: focus returns to the control that opened it, or, if a redraw replaced that
     control, to the one that again finds afresh (backFind: a control that stands for a Sheet's opener carries data-back). With neither it is left alone. */
  function focusBack(from,again){
    var b=from; if(!(b&&b.isConnected)&&again) b=again();
    try{ if(b&&b.focus) b.focus({preventScroll:true}); }catch(e){}
  }
  function backFind(key){ return function(){ return [].filter.call(document.querySelectorAll('[data-back]'),function(x){ return x.getAttribute('data-back')===key; })[0]||null; }; }
  /* ---- BACK CLOSES THE TOP SHEET ---------------------------------------------------------------------
     Opening a Sheet pushes one history entry at the address the page is at, marked in its state ({sheet:n}, n the depth), so Back (a phone's
     button, a browser's swipe) takes the entry and closes the top Sheet only, through that Sheet's own close (bkOpen's second argument): the
     draft stays, the focus goes back to the opener (focusBack). A close that refuses (the order sheet while Place is on its way) is refused
     for Back too, and the entry is put back. A Sheet that comes down by its own controls hands its entry back (bkDrop): one move back in
     the history for all that are owed, made once the current work is done, so a lapse that shuts several goes back once and a Sheet opened
     straight after a close takes the entry over. An entry left behind (a reload, a Forward onto it) is stepped off at once. NOTHING IS
     PUSHED while the address carries a key or a token: a sign-in link (/s#<token>), a hand-over key (/app#<key>, /app#qr.<key>, /app#code),
     or anything the page reads off its address but a place, #thread or an order (#o=<id>); that Sheet closes by its own controls alone.
     The owner's page pushes none of this. */
  var bkStack=[], bkOwe=0, bkTick=false;
  function bkClean(){
    var p=location.pathname||'', h=location.hash||'';
    return (p==='/'||p==='/app')&&(!h||!!placeOf(h)||h==='#thread'||!!orderIn(h));
  }
  function bkAt(n){ for(var i=bkStack.length-1;i>=0;i--) if(bkStack[i].n===n&&!bkStack[i].dead) return i; return -1; }
  function bkGo(){
    if(bkTick||!bkOwe) return;
    bkTick=true;
    Promise.resolve().then(function(){ bkTick=false; var k=bkOwe; bkOwe=0; if(k) try{ history.go(-k); }catch(e){} });
  }
  function bkTrim(){ while(bkStack.length&&bkStack[bkStack.length-1].dead){ bkStack.pop(); bkOwe++; } bkGo(); }
  function bkOpen(n,shut){
    if(OWNER) return;
    var i=bkAt(n); if(i>=0){ bkStack[i].shut=shut; return; }
    if(bkOwe>0) bkOwe--;
    else if(bkClean()){ try{ history.pushState({sheet:bkStack.length+1},''); }catch(e){ return; } }
    else return;
    bkStack.push({n:n,shut:shut});
  }
  function bkDrop(n){ var i=bkAt(n); if(i<0) return; bkStack[i].dead=true; bkTrim(); }
  if(!OWNER){
    try{ var bs=history.state; if(bs&&typeof bs.sheet==='number') history.replaceState(null,''); }catch(e){}
    window.addEventListener('popstate',function(){
      var s=history.state, d=s&&typeof s.sheet==='number'?s.sheet:0;
      if(d>bkStack.length){ bkOwe+=d-bkStack.length; bkGo(); return; }
      while(bkStack.length>d){
        var r=bkStack.pop();
        if(r.dead) continue;
        if(r.shut()===false){ bkStack.push(r); for(var i=d+1;i<=bkStack.length;i++) try{ history.pushState({sheet:i},''); }catch(e){} return; }
      }
      bkTrim();
    });
  }
  /* ---- A YES OR NO IS A SHEET (Phase 7d part 1, his decision 4: no native confirm on this page) ----------------
     Cancel this order, the same step at the order limit, and Withdraw a link each ask in the system's Sheet over the page, which
     restates what goes: the order by its mark, its size, its word and its figure, the link by its day, its state and what it has
     done. One danger action sends the request the old confirm sent, the same body and the same id; the ghost keeps. The Sheet closes
     on the ghost, the close control, the scrim and Escape, and focus goes back to the control that opened it (found again by its
     data-yn if a redraw replaced it); Tab stays inside. A lapse or a log out takes it down (ynShut, in lapsed and lock), so it is
     never left over the door. Built from the page's own nodes at the root of the body, last, so it lies over the order sheet. */
  var yn=null;
  /* the owner script, where it is spliced in, sets this to mark each Sheet this opens as its own page's (stmt/owner.js); the customer's page leaves it null */
  var sheetOwn=null;
  /* the owner script, where it is spliced in, sets this to say whether another Sheet of its own (the vault's, raised by a gate's Open the vault) lies over this one: a key is then that Sheet's, and this one acts on none; the customer's page leaves it null */
  var sheetOver=null;
  /* the controls of the sheet in the order Tab visits them: its buttons, and a field or a tile (a group of tiles is one stop, the one picked or the first) */
  function ynTabs(box){
    return [].filter.call(box.querySelectorAll('button,input,select,textarea'),function(x){
      if(x.disabled||x.type==='hidden') return false;
      if(x.type==='radio'&&x.name){
        var g=[].filter.call(box.querySelectorAll('input[type=radio]'),function(r){ return r.name===x.name; });
        return x===(g.filter(function(r){ return r.checked; })[0]||g[0]);
      }
      return true;
    });
  }
  function ynKeys(ev){
    if(!yn) return;
    if(sheetOver&&sheetOver()&&!yn.box.contains(ev.target)) return;
    if(ev.key==='Escape'){ ev.preventDefault(); ev.stopPropagation(); ynShut(); return; }
    if(ev.key!=='Tab') return;
    var f=ynTabs(yn.box), i=f.indexOf(document.activeElement);
    if(!f.length) return;
    if(i<0&&!yn.box.contains(document.activeElement)&&document.activeElement!==yn.box){ ev.preventDefault(); f[ev.shiftKey?f.length-1:0].focus(); }
    else if(ev.shiftKey&&i<=0){ ev.preventDefault(); f[f.length-1].focus(); }
    else if(!ev.shiftKey&&i===f.length-1){ ev.preventDefault(); f[0].focus(); }
  }
  /* shut it; quiet when the page is leaving it (a lapse, a log out) and focus has nowhere to go back to */
  function ynShut(quiet){
    if(!yn) return;
    var q=yn; yn=null;
    bkDrop('yn');
    if(q.shut) q.shut();   /* told it has come down, whichever way, the action's too, which runs just after: a caller awaiting the answer reads the action first (ownerAsk) */
    document.removeEventListener('keydown',ynKeys,true);
    if(q.wrap.parentNode) q.wrap.parentNode.removeChild(q.wrap);
    behind();
    if(quiet) return;
    focusBack(q.opener,q.again);
  }
  /* the hold's answer: its plain words when it refuses, '' when the action may go; a hold that throws refuses nothing, since the check inside the action stays the backstop */
  function ynHeld(hold){ try{ return String(hold()||''); }catch(e){ return ''; } }
  /* a refusal said in the Sheet's foot, above its two answers, drawn when there is one to say and taken down at the next thing he changes in the Sheet */
  function ynSay(foot,text){
    var n=foot.querySelector('#ynSay');
    if(!n){ n=el('div','amb-notice amb-notice--warn'); n.id='ynSay'; n.setAttribute('role','alert'); n.appendChild(ambIcon('info')); n.appendChild(el('span',null,'')); foot.insertBefore(n,foot.firstChild); }
    n.lastChild.textContent=text;
  }
  function ynClear(){ var n=yn&&yn.box.querySelector('#ynSay'); if(n) n.parentNode.removeChild(n); }
  /* q: title, body (nodes), go and keep (the two answers' words), yes (what the danger action does), hold (optional: asked before the Sheet
     shuts, answering the words that keep it open, or ''), opener (the control to give focus back to), again (finds it afresh if a redraw
     took it away) and shut (told when the Sheet comes down, however) */
  function ynOpen(q){
    ynShut(true);
    /* a yes or no is the system's dialog too (it lies over the order sheet, both in the top layer, the later on top): the title and its close, the
       restated lines, the danger action first and the answer that keeps last */
    var box=sheetNode('ynSheet','ynsheet','ynT'); if(sheetOwn) sheetOwn(box); var wrap=box;
    var head=el('div','amb-sheet__head'), body=el('div','amb-sheet__body');
    var h=el('h2','amb-sheet__title',q.title); h.id='ynT'; head.appendChild(h);
    var x=el('button','amb-circle'); x.type='button'; x.id='ynX'; x.setAttribute('aria-label',tw('x.close'));
    x.appendChild(ambIcon('close')); x.addEventListener('click',function(){ ynShut(); }); head.appendChild(x);
    q.body.forEach(function(n){ body.appendChild(n); });
    /* BOTH ANSWERS ARE PILLS. The one that commits is coloured, Ambient's danger pill
     for one that cannot be taken back and its accent for a plain one (the asker says which); the one that keeps is the quiet pill under it.
     BOTH STAND IN AMBIENT'S SHEET FOOT, in view at the sheet's foot while a long body scrolls under them, else on a phone the Send
     stands under the fold */
    var foot=el('div','amb-sheet__foot');
    var go=el('button','amb-pill amb-pill--block amb-pill--danger',q.go); go.type='button'; go.id='ynGo';
    /* a Sheet that gives a hold (the owner script's Change sheet and Reason sheet) has it asked BEFORE the Sheet shuts, by a listener that
       stands ahead of the action's and stops it when the hold refuses; the refusal is said in the Sheet's foot, nothing is sent and nothing is lost, and the answer stands until he changes something in the Sheet.
       A Sheet with no hold (the customer's Cancel and Withdraw, every other ask) shuts and acts as it always did, by the listener below, unchanged. */
    go.addEventListener('click',function(ev){ if(!yn||yn.wrap!==wrap||!yn.hold) return; var held=ynHeld(yn.hold); if(held){ ev.stopImmediatePropagation(); ynSay(foot,held); } });
    go.addEventListener('click',function(){ if(!yn||yn.wrap!==wrap) return; ynShut(); q.yes(); });
    var keep=el('button','amb-pill amb-pill--block amb-pill--quiet',q.keep); keep.type='button'; keep.id='ynKeep'; keep.addEventListener('click',function(){ ynShut(); });
    foot.appendChild(go); foot.appendChild(keep);
    box.appendChild(head); box.appendChild(body); box.appendChild(foot);
    sheetShow(box,function(){ ynShut(); });
    yn={wrap:wrap, box:box, opener:q.opener||document.activeElement, again:q.again||null};
    yn.shut=q.shut||null;
    yn.hold=q.hold||null;
    if(yn.hold){ box.addEventListener('input',ynClear); box.addEventListener('change',ynClear); }
    bkOpen('yn',function(){ ynShut(); });
    behind();
    document.addEventListener('keydown',ynKeys,true);
    try{ box.focus({preventScroll:true}); }catch(e){}
  }
  /* the control with this data-yn, found afresh after a redraw */
  function ynFind(key){ return function(){ return [].filter.call(document.querySelectorAll('[data-yn]'),function(x){ return x.getAttribute('data-yn')===key; })[0]||null; }; }
  /* the order as the limit list draws it: its mark with the size under it, its word, its figure and the day it was placed */
  function ynOrderRow(o){
    return hList([hRow({tag:'div', thumb:markThumb(o.product,'md'), title:bookTitle(o.product,o.qty,oUnit(o)), sub:stateWord(o)+DOT+tw('sh.placed',{t:Dd(stamp,o.at)}), amount:rm((+o.total||0)+(+o.delivery||0))})]);
  }
  /* Cancel this order: the order, what is lost and what becomes of the money; send is the call the old confirm let through */
  function ynCancel(o,opener,key,send){
    var paid=+o.paid||0;
    ynOpen({title:tw('yn.orderH'), opener:opener, again:ynFind(key), go:tw('ord.cancel'), keep:tw('yn.keepOrder'), yes:send,
      body:[ynOrderRow(o), el('p',null,tw('yn.orderLost')), el('p',null,paid>0?tw('yn.orderPaid',{rm:rm(paid)}):tw('yn.orderNone'))]});
  }
  /* one draw for every step; the control that had focus gets it back, found by its data-k */
  function sheetDraw(){
    if(!osh) return;
    var fo=document.activeElement, inside=!!fo&&osh.box.contains(fo), fk=inside?fo.getAttribute('data-k'):null;
    /* emptying the body scrolled it back to its top, so every choice tapped
       (Deliver, A friend, a window) threw the sheet up and away from the field in hand; a redraw of the same step keeps its place */
    var was=osh.drawn, keepY=osh.body.scrollTop||0;
    osh.head.textContent=''; osh.body.textContent=''; osh.foot.textContent='';
    if(draft.step==='limit'&&openN()<OMAX) draft.step='form';
    if(draft.step==='check') drawCheck(); else if(draft.step==='ask') drawAsk(); else if(draft.step==='sent') drawSent(); else if(draft.step==='limit') drawLimit(); else if(draft.step==='spot'&&draft.spotEdit) drawSpot(); else drawForm();
    osh.drawn=draft.step+(draft.spotEdit?':spot':'');
    osh.body.scrollTop=was===osh.drawn?keepY:0;
    osh.foot.hidden=!osh.foot.firstChild;
    if(TALLY) TALLY.at();
    if(fk){ var back=[].filter.call(osh.box.querySelectorAll('[data-k]'),function(x){ return x.getAttribute('data-k')===fk; })[0];
      if(back) try{ back.focus({preventScroll:true}); }catch(e){} }
    /* a redraw that took the focused control away (Place, once it is answered) leaves focus on the sheet itself, never on
       the page behind it, so Escape and Tab still reach the sheet */
    if(inside&&!osh.box.contains(document.activeElement)) try{ osh.box.focus({preventScroll:true}); }catch(e){}
  }
  function sheetHead(title,back){
    if(back){ var b=el('button','amb-circle'); b.type='button'; b.setAttribute('aria-label',tw('sh.change')); b.setAttribute('data-k','back'); b.disabled=!!draft.busy;
      b.appendChild(ambIcon('back')); b.addEventListener('click',back); osh.head.appendChild(b); }
    if(title!=null){ var h=el('h2','amb-sheet__title',title); h.id='oshT'; osh.head.appendChild(h); }
    var x=el('button','amb-circle'); x.type='button'; x.setAttribute('aria-label',tw('x.close')); x.setAttribute('data-k','close'); x.disabled=!!draft.busy;
    x.appendChild(ambIcon('close')); x.addEventListener('click',sheetDismiss); osh.head.appendChild(x);
  }
  /* a question answered by the system's Segment (two to four short answers) or, past four (a delivery's windows), its wrapping Segment, as a row of filters is: the chosen
     one is pressed, and a question with no answer yet carries Choose one beside it (two grey answers read as nothing to do). data-k by position:
     a product's word never reaches the page */
  function oChoice(legend,opts,cur,key,pick,need){
    var fs=el('fieldset','amb-field');
    if(legend){ var lg=el('legend','amb-field__label',legend);
      if(need){ lg.appendChild(document.createTextNode(' ')); lg.appendChild(el('span','amb-chip amb-chip--warn',tw('sh.choose'))); }
      fs.appendChild(lg); }
    var g=el('div','amb-segment'+(opts.length>4?' amb-segment--wrap':'')); g.setAttribute('role','group');
    opts.forEach(function(o,i){
      var b=el('button','amb-segment__opt'); b.type='button'; b.setAttribute('data-k',key+':'+i); b.setAttribute('aria-pressed',o[0]===cur?'true':'false');
      if(typeof o[1]==='string') b.textContent=o[1]; else { b.appendChild(o[1]); b.setAttribute('aria-label',o[2]); }
      b.addEventListener('click',function(){ pick(o[0]); });
      g.appendChild(b);
    });
    fs.appendChild(g);
    return fs;
  }
  /* what the sheet still needs, and the control that asks it */
  function formMiss(){
    if(assoc&&draft.forFriend==null) return [tw('sh.whyFor'),'[data-k="for:0"]'];
    if(!quotes().length) return [tw('sh.whySize'),'[data-k^="size"]'];
    if(draft.pool) return ['',''];
    /* the way is never preset from an earlier order, so a sheet waits for it */
    if(draft.mode!=='collect'&&draft.mode!=='deliver') return [tw('sh.whyWay'),'[data-k="mode:0"]'];
    /* a new delivery is always a spot, Order as them included (one kept for that order alone) */
    if(draft.mode==='deliver'&&!draft.amend&&!draft.spot) return [tw(act?'sp.whyThem':'sp.why'),'.ospots input,#spHere,#spAdd'];
    if(draft.mode==='deliver'&&String(draft.place||'').trim().length<2&&!draft.pin&&!draft.pinKept) return [tw('sh.whyWhere'),'#oWhere'];
    /* and where to leave it if nobody meets us (his word of 29 Dec 2026), on every new delivery of theirs; optional on Order as them */
    if(draft.mode==='deliver'&&!draft.amend&&!act&&leaveCut(draft.leave).length<LEAVE_MIN) return [tw('sh.whyLeave'),'#oLeave'];
    if(draft.mode==='deliver'&&!draft.slot&&draft.byHour) return [tw('sh.whyHour'),'#oDay'];
    if(draft.mode==='deliver'&&winWay()==='') return [tw('sh.whyTime'),'[data-k="win:0"]'];
    if(draft.mode!=='deliver'&&draft.when==='day'&&!wantOk(draft.wantBy)) return [tw('sh.whyWhen',{n:WANT_DAYS}),'#oWant'];
    return ['',''];
  }
  function formWhy(){ return formMiss()[0]; }
  /* REVIEW TAPPED BEFORE THE SHEET IS READY (a grey Review said nothing): the line under the total
     already says why, so the tap takes them to the control that asks it, in view and in focus */
  function formShow(){
    var m=formMiss(), t=m[1]&&osh?osh.body.querySelector(m[1]):null;
    if(!t) return;
    try{ t.scrollIntoView({block:'center', behavior:'smooth'}); }catch(e){}
    try{ t.focus({preventScroll:true}); }catch(e){}
  }
  /* FUTURE-DATED ORDERS: the day they want it by, tomorrow to WANT_DAYS days on in Kuala Lumpur, the
     Worker's wantByFault the check behind it; left for as soon as it can come, nothing is sent */
  function klPlus(n){ var d=new Date(todayKL()+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); }
  function wantOk(v){ return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(v||''))&&v>=klPlus(1)&&v<=klPlus(WANT_DAYS); }
  /* A DELIVERY'S TIME, as soon as it can or one hour of one day inside the Counter's hours (the Worker's slotsOn and slotSpan, carried below);
     an hour partly inside says the part inside. They choose one of the two before Review; Order as them stands at ASAP (the delivery rules never stop the
     owner). THE CLOCK's rules are stmt/window.js's (60% paid before anything is begun, how many go out in an hour: GET /slots, read when Deliver is
     chosen), and they warn: a busy hour may still be asked for, and it is confirmed with them */
  /*__WINDOW__*/
  var START=__START__, winFull=[], winFullAt=0;
  var seeOrder=null;   /* where See the order goes when it is not this page, which it always is here */
  var winOrders=null;   /* every order, where the page holds them all, which is never here */
  function winFullRead(){
    if(act){ var every=winOrders&&winOrders(); winFull=every?slotsFull(slotLoad(every,Date.now(),START),START):[]; return; }
    if(Date.now()-winFullAt<60000) return;
    winFullAt=Date.now();
    api('/slots').then(function(r){ var f=r&&r.body&&r.body.ok&&Array.isArray(r.body.full)?r.body.full:[]; if(f.join()===winFull.join()) return; winFull=f; if(osh&&draft.step==='form'&&draft.mode==='deliver') sheetDraw(); });
  }
  function winCfg(){ return !hoursError&&counterHours&&counterHours.config||null; }
  function winOpen(){ var now=Date.now(), out=[]; for(var k=0;k<=7;k++) out=out.concat(slotsOn(klPlus(k),winCfg(),now)); return out; }
  function winWay(){ return draft.slot||draft.byHour?'hour':draft.asap||act?'soon':''; }
  function winBig(){ var qs=quotes(), t=0; qs.forEach(function(x){ t+=+x.total||0; }); return draft.mode==='deliver'&&!draft.pool&&(t>START.big+0.004||qs.some(function(x){ return x.over; })); }
  /* what is said under a delivery's time: the hour chosen, a busy one and by when to pay for it; ASAP's wait at a busy time; a large order's resupply run */
  function winSay(cho){
    var out=[];
    if(cho){
      out.push(tw('sh.winSpan',{a:winPart(cho.span,0), b:winPart(cho.span,1), d:ymdDay(winDay(cho.slot))}));
      if(winFull.indexOf(cho.slot)>=0) out.push(tw('sh.winFull'));
      if(slotStart(cho.slot)>Date.now()){ var by=new Date(slotStart(cho.slot)).toISOString(); out.push(tw('sh.winPay',{t:oDay(by)+' '+hhmm(by)})); }
    } else {
      if(winWay()==='soon') out.push(tw('sh.winAsap'));
      out.push(tw('sh.winHint'));
    }
    if(winBig()) out.push(tw('sh.winBig'));
    return out.join(' ');
  }
  function winDay(slot){ return String(slot||'').slice(0,10); }
  function winPart(span,i){ return String(span||'').split('-')[i]||''; }
  /* A DELIVERY'S EXACT SPOT. Read once on this phone (Use my location), found by search, or out of a map link they
     paste, read here; a short Google link, which only a redirect opens, is kept as the link for the desk to open. Sealed at
     Place to our key, as a slip is but under its own info (pinSeal), so the site holds ciphertext alone and only our vault
     opens it. Kept nowhere on the phone */
  function pinPt(a,b){ return typeof a==='number'&&typeof b==='number'&&isFinite(a)&&isFinite(b)&&a>=-90&&a<=90&&b>=-180&&b<=180&&!(a===0&&b===0); }
  /* a link, or two figures, is read by the one reader every page of ours
     reads with, so a share reads alike everywhere: Google Maps, Waze and Apple Maps, the link out of the words around it, the two figures
     alone; a short link, which only a redirect opens, is kept as the link for us to open */
  /*__PLACELINK__*/
  function pinRead(v){
    var t=String(v||''); if(!t.trim()||t.length>4000) return null;
    var r=null; try{ r=placeLink(t); }catch(e){ r=null; }
    if(!r) return null;
    if(r.short) return /^https:[/][/]/.test(r.short)&&r.short.length<=600?{link:r.short, src:'link'}:null;
    if(!pinPt(r.lat,r.lng)) return null;
    var p={lat:r.lat, lng:r.lng, src:r.src==='pin'?'pin':'link'}, u=p.src==='link'?LINKS.parts(t).filter(function(x){ return x.href&&LINKS.card(x.href); })[0]:null;
    /* the link itself goes with the point, sealed with it, so what opens on either side is the place they chose and not only its figures */
    if(u&&u.href.length<=600) p.url=u.href;
    /* a point that is only near them says so by its link, so with none, or with words of theirs beside it (their door, as they typed it), all of it
       goes whole for us to place */
    if(r.near&&(!p.url||LINKS.parts(t).some(function(x){ return !x.href&&/[A-Za-z0-9]/.test(x.text); }))) return null;
    return p;
  }
  /* the phone's location, read once, fresh, and kept nowhere: done(point) or done(null, why); why is 'denied' where the page was told no (the
     question answered no, or the phone's own setting), 'off' where the phone could not place itself in time, and 'wait' where 20 seconds pass
     with no answer at all (the phone's question most likely still open: its time to answer is not the read's), after which the answer, when it
     comes, is given too, so an Allow tapped late still fills the spot in */
  function geoCan(){ var g=null; try{ g=navigator.geolocation; }catch(e){} return !!g&&typeof g.getCurrentPosition==='function'; }
  function geoRead(done){
    var fin=false, waited=false;
    function end(p,why){ if(fin) return; if(!p&&why==='wait'){ if(waited) return; waited=true; } else fin=true; done(p,p?'':why||'off'); }
    setTimeout(function(){ end(null,'wait'); },20000);
    try{ navigator.geolocation.getCurrentPosition(function(pos){ var c=pos&&pos.coords, a=c?+c.latitude:NaN, b=c?+c.longitude:NaN;
        end(pinPt(a,b)?{lat:a, lng:b, acc:Math.round(+c.accuracy||0), src:'gps'}:null,'off'); },
      function(err){ end(null,err&&err.code===1?'denied':'off'); },{enableHighAccuracy:true, maximumAge:0, timeout:15000}); }catch(e){ end(null,'off'); }
  }
  /* a delivery's location is compulsory, so it must be easy, never easily missed, and never only an error:
   A REFUSAL SAYS WHICH IT WAS AND THE WAY OUT ON THIS DEVICE, the device engine's code (engine/device.mjs locateWay, locateOff) in the
   Counter's own words, and the sheet offers the other way in beside it (the address or a map link). A rough point is kept, and said so. */
  var PIN_ROUGH_M=300;
  /* the device a location line names is the engine's reading that chose the line (a Galaxy tablet asking for the desktop site is a tablet there,
     a computer to DEV), so the line and its steps agree */
  function devLoc(){ return DEVD.kind==='computer'?word('dev.computer'):DEVD.kind==='tablet'?(IPAD?'iPad':word('dev.tablet')):word('dev.phone'); }
  function hereWhy(why){
    if(why==='wait') return tw('sh.pinNoAnswer',{dev:devLoc()});
    var code=why==='denied'?DEVICE.locateWay(DEVD):why==='none'?'none':DEVICE.locateOff(DEVD);
    var lead=why==='denied'?tw('sh.pinBlocked')+' ':why==='none'||code==='offDesk'?'':tw('sh.pinLost',{dev:devLoc()})+' ';
    return lead+tw('loc.'+code,{browser:tw('br.'+DEVD.browser), dev:devLoc()});
  }
  /* a point from the phone placed more roughly than a doorstep (300 m: a phone with Precise Location off, or Chrome's Approximate, is placed to
     kilometres; a phone indoors to tens of metres) is kept, said so on its row and under it, with the switch that makes it exact on this device */
  function roughFar(p){ if(!p||p.src!=='gps'||!(+p.acc>PIN_ROUGH_M)) return ''; var m=Math.round(+p.acc/50)*50; return m<1000?tw('sp.farM',{n:m}):tw('sp.farKm',{n:Math.round(+p.acc/100)/10}); }
  function preciseWay(){ return tw('loc.'+DEVICE.locatePrecise(DEVD),{browser:tw('br.'+DEVD.browser), dev:devLoc()}); }
  function pinRough(p){ var far=roughFar(p); return far?tw('sh.pinRough',{far:far})+' '+preciseWay():''; }
  /* the editor's own read, moved on (pinTurn) by another editor or sheet opening and by Remove, so an answer that comes late lands only in the
     editor that asked, never in another spot's, and never on the delivery */
  var pinTurn=0;
  function pinHere(){
    if(!geoCan()){ draft.pinMsg=hereWhy('none')+' '+tw(draft.pin?'sh.pinRoughEd':'sh.pinOrField'); sheetDraw(); return; }
    var turn=++pinTurn;
    draft.pinBusy=true; draft.pinMsg=tw('sh.pinWait'); sheetDraw();
    geoRead(function(p,why){
      if(turn!==pinTurn) return;
      draft.pinBusy=false;
      /* off its step it is said nowhere; the only way back to a spot's editor is spotOpen, which lets this read go, so a silence (wait) found
         here leaves no Allow tapped later to land (the delivery's own read, below, has ways back and lets go itself) */
      if(!osh||draft.step!=='spot'){ draft.pinMsg=''; return; }
      if(p){ draft.pin=p; draft.pinMsg=''; } else draft.pinMsg=hereWhy(why)+' '+tw(draft.pin?'sh.pinRoughEd':'sh.pinOrField');
      sheetDraw(); });
  }
  /* USE MY LOCATION ON THE DELIVERY ITSELF, one tap
     beside the saved spots, never behind Add a spot. The point is read once, fresh, and stands as this order's spot alone (My location, this order only),
     sealed at Place to our key as every spot is; nothing of it is kept on the phone. Order as them draws none: his phone is not where they are. */
  /* The answer may come up to 20 seconds after the tap, so it lands only where it was asked: hereTurn moves when another sheet opens or another spot
     is picked, and an answer that finds the sheet in a spot's editor, or the way no longer Deliver, is dropped rather than set as a point there. */
  var hereTurn=0;
  function spotHere(){
    if(!geoCan()){ draft.hereMsg=hereWhy('none'); draft.hereFail=true; sheetDraw(); return; }
    leaveKeep();   /* the line typed for the spot picked stays with it */
    var turn=++hereTurn, was=draft.leave;   /* and one typed while the phone answers is this place's */
    draft.hereBusy=true; draft.hereFail=false; draft.hereMsg=tw('sh.pinWait'); sheetDraw();
    geoRead(function(p,why){
      if(turn!==hereTurn) return;
      draft.hereBusy=false;
      /* off the delivery it is let go for good, a silence (wait) included, so an Allow tapped later never replaces the spot picked meanwhile
         when they come back from the check or from I will collect */
      if(!osh||draft.step!=='form'||draft.mode!=='deliver'){ hereTurn++; draft.hereMsg=''; draft.hereFail=false; return; }
      if(p){ var typed=draft.leave; spotPick({id:mintRid(), label:tw('sp.hereName'), addr:'', pt:p, once:true}); if(typed!==was) draft.leave=typed; var rough=pinRough(p); draft.hereMsg=rough||tw('sh.pinOk'); draft.hereFail=!!rough; }
      else { draft.hereMsg=hereWhy(why); draft.hereFail=true; }
      sheetDraw(); });
  }
  /* "too complicated ... either enter their address, or use exact location, and a label. That is it": A SPOT IS
     A NAME AND ONE WAY TO FIND IT. The name is plain words (its grey suggestion Home, Shop or Work) and is the one part that travels
     in the clear, as the order's place; the way to find it is EITHER the address as they type it, OR a map link pasted into that same
     field, OR Use my location. The address, the link and the point are sealed on this phone to our key (salt-pin v1), so only
     we can open them. A spot is kept on this phone by itself (at most three an account, under
     salt-spots:<username>); Order as them and a store that throws keep it for this order alone. A spot filed before this day carried an
     area and a floor or unit: both are read back as its address. Counter Batch C's rules stand: none picked on opening, one saved is
     picked, Remove asks nothing. */
  var SPOT_MAX=3;
  /* what they type or paste is kept whole, a long link included, for us to read */
  var ADDR_MAX=1000;
  function spotKey(){ return 'salt-spots:'+user; }
  function spotPt(p){ return !!p&&typeof p==='object'&&(p.src==='gps'||p.src==='link'||p.src==='search'||p.src==='pin')&&(pinPt(p.lat,p.lng)||typeof p.link==='string'); }
  function spotAddrOf(s){ return spotCut(typeof s.addr==='string'?s.addr:[s.unit,s.place].filter(function(x){ return typeof x==='string'&&x.trim(); }).join(', '),ADDR_MAX); }
  function spotOk(s){ return !!s&&typeof s.id==='string'&&typeof s.label==='string'&&spotCut(s.label,24).length>=2&&(spotAddrOf(s).length>=5||spotPt(s.pt)); }
  function spotsRead(){
    try{ var v=JSON.parse(localStorage.getItem(spotKey())||'[]');
      return (Array.isArray(v)?v:[]).filter(spotOk).slice(0,SPOT_MAX).map(function(s){ return {id:s.id, label:spotCut(s.label,24), addr:spotAddrOf(s), pt:spotPt(s.pt)?s.pt:null, leave:leaveCut(s.leave)}; }); }
    catch(e){ return null; }
  }
  function spotsWrite(L){ try{ localStorage.setItem(spotKey(),JSON.stringify(L.slice(0,SPOT_MAX))); return true; }catch(e){ return false; } }
  /* WHERE TO LEAVE IT IF WE DO NOT MEET THEM, asked on every new delivery beside where it is going. It is kept with the saved spot on this phone,
     so it is typed once a spot, and sealed with the spot at Place: it says as much of a door as the address does, so it never travels in the clear */
  var LEAVE_MAX=140, LEAVE_MIN=2;
  function leaveCut(v){ return spotCut(typeof v==='string'?v:'',LEAVE_MAX); }
  function leaveKeep(){
    var s=draft.spot, v=leaveCut(draft.leave); if(!s||v.length<LEAVE_MIN) return;
    s.leave=v;
    if(act||s.once) return;
    var L=spotsRead(), hit=false; if(!L) return;
    L.forEach(function(x){ if(x.id===s.id&&x.leave!==v){ x.leave=v; hit=true; } });
    if(hit) spotsWrite(L);
  }
  function leaveField(){
    var li=el('input','amb-input'); li.id='oLeave'; li.type='text'; li.maxLength=LEAVE_MAX; li.value=draft.leave||''; li.autocomplete='off'; li.required=!act;
    li.placeholder=tw('sh.leavePh'); li.setAttribute('data-k','leave');
    li.addEventListener('input',function(){ draft.leave=li.value; formFoot(); });
    var h=el('span','amb-field__hint',tw(act?'sh.leaveHintThem':'sh.leaveHint')); h.id='oLeaveHint'; li.setAttribute('aria-describedby','oLeaveHint');
    return ambField(tw('sh.leave'),'oLeave',li,h);
  }
  function spotCut(s,n){ return String(s||'').split(' ').filter(function(x){ return !!x; }).join(' ').slice(0,n).trim(); }
  var DOT=' '+String.fromCharCode(183)+' ';
  /* a long address, a pasted link most of all, is said in its first 60 characters on the list */
  function spotDetail(s){ var far=roughFar(s.pt); return far?tw('sp.rough',{far:far}):s.pt?tw('sp.exact'):s.addr.length>60?s.addr.slice(0,59)+String.fromCharCode(8230):s.addr; }
  function spotPick(s){ if(draft.spot&&draft.spot.id!==s.id&&!s.once) leaveKeep(); draft.spot={id:s.id, label:s.label, addr:s.addr||'', pt:s.pt||null, once:!!s.once, leave:leaveCut(s.leave)}; draft.place=s.label; draft.pin=s.pt||null;
    /* the spot's own line. What they typed stands while the spot is the same one, their location read again, or no spot was picked yet; another
       spot never takes the line of the one before it */
    if(draft.leaveOf!==s.id&&!(s.once&&s.label===tw('sp.hereName')&&draft.leaveOf==='here')&&(draft.leaveOf||!leaveCut(draft.leave))) draft.leave=draft.spot.leave;
    draft.leaveOf=s.once&&s.label===tw('sp.hereName')?'here':s.id; }
  function spotOpen(s){
    /* the form's read and any editor's read before it are let go: their answers, late, land nowhere (the review's H3 and M4) */
    hereTurn++; draft.hereBusy=false; draft.hereMsg=''; draft.hereFail=false; pinTurn++; draft.pinBusy=false;
    draft.spotEdit={id:s?s.id:'', label:s?s.label:tw('sp.nameDef'), addr:s?s.addr||'':'', once:!!(s&&s.once), leave:s?(draft.spot&&draft.spot.id===s.id?leaveCut(draft.leave):leaveCut(s.leave)):''};
    draft.pin=s&&s.pt||null; draft.pinMsg=''; draft.step='spot'; sheetDraw();
  }
  /* a field of the system: its label, the native control carrying the system's class, and its hint */
  function ambField(label,id,input,hint){
    var f=el('div','amb-field'), l=el('label','amb-field__label',label); l.htmlFor=id; f.appendChild(l); f.appendChild(input); if(hint) f.appendChild(hint); return f;
  }
  /* WHERE A SPOT IS, AS A LINK TO THE MAP: the place the link they gave names, or the point, and which map it opens. Drawn from the address alone,
     nothing fetched, and opened only by their tap */
  function spotCard(p,label){
    if(!p) return null;
    var own=String(p.url||p.link||''), c=LINKS.card(own), href=c?own:pinPt(p.lat,p.lng)?pointHref('',p.lat,p.lng):'';
    if(!href) return null;
    var th=el('span','amb-thumb amb-thumb--sm'); th.setAttribute('aria-hidden','true'); th.appendChild(ambIcon('pin'));
    var a=hRow({tag:'a', attrs:{href:href, id:'spMap'}, thumb:th, title:c&&c.place||label||tw('msg.place'), sub:c?tw('sp.openIn',{map:c.site}):tw('sp.openMap')});
    if(href.slice(0,6)==='https:'){ a.target='_blank'; a.rel=LINKS.REL; }
    var mk=ambIcon('chevron'); mk.classList.add('amb-row__more'); a.appendChild(mk);
    var w=el('div','amb-list'); w.appendChild(a); return w;
  }
  function spotList(L){
    var fs=el('fieldset','amb-options ospots'), lg=el('legend','amb-field__label',tw('sh.whereTo'));
    /* where it is going is asked as every unanswered question is, Choose one beside it, and says why it is asked */
    if(!draft.spot){ lg.appendChild(document.createTextNode(' ')); lg.appendChild(el('span','amb-chip amb-chip--warn',tw('sh.choose'))); }
    fs.appendChild(lg);
    if(!act){ var need=el('p','amb-field__hint',tw('sh.whereNeed')); need.id='spNeed'; fs.appendChild(need); }
    var cur=draft.spot&&draft.spot.id, rows=L.slice();
    if(draft.spot&&draft.spot.once) rows.push(draft.spot);
    rows.forEach(function(s,i){
      var row=el('div','ospot'), lab=el('label','amb-option'), r=el('input','amb-vh amb-option__input');
      r.type='radio'; r.name='ospot'; r.value=s.id; r.checked=cur===s.id; r.setAttribute('data-k','spot:'+i);
      r.addEventListener('change',function(){ spotPick(s); hereTurn++; draft.hereBusy=false; draft.hereMsg=''; draft.hereFail=false; sheetDraw(); });
      var mk=el('span','amb-option__mark'); mk.setAttribute('aria-hidden','true');
      lab.appendChild(r); lab.appendChild(mk); lab.appendChild(el('span','amb-option__title',s.label));
      lab.appendChild(el('span','amb-option__sub',spotDetail(s)+(!s.pt&&!act?DOT+tw('sp.noPt'):'')+(s.once&&!act?DOT+tw('sp.once'):''))); row.appendChild(lab);
      var ed=el('button','amb-pill amb-pill--quiet amb-pill--sm ospot__edit',tw('sp.edit')); ed.type='button'; ed.setAttribute('aria-label',tw('sp.editOf',{n:s.label})); ed.setAttribute('data-k','spotedit:'+i);
      ed.addEventListener('click',function(){ spotOpen(s); }); row.appendChild(ed); fs.appendChild(row);
    });
    if(draft.spot&&draft.spot.pt){ var sc=spotCard(draft.spot.pt,draft.spot.label); if(sc) fs.appendChild(sc); }
    if(!act){
      /* a spot with its address alone is found from the address before we confirm; the way to its exact point is said under the list */
      if(draft.spot&&!draft.spot.pt){ var ap=el('p','amb-field__hint',tw('sp.addPt')); ap.id='spAddPt'; fs.appendChild(ap); }
      /* the location is the way in: filled while nothing is picked, quiet once a spot is, so Review stays the one filled control (the review's L10) */
      var here=el('button','amb-pill'+(draft.spot?' amb-pill--quiet':'')+' ospot__add',tw('sh.pinHere')); here.type='button'; here.id='spHere'; here.setAttribute('data-k','spothere'); here.disabled=!!draft.hereBusy;
      here.addEventListener('click',spotHere); fs.appendChild(here);
      if(draft.hereMsg){ var hs=el('p','amb-field__hint',draft.hereMsg); hs.id='spHereSay'; hs.setAttribute('role','status'); fs.appendChild(hs); }
      /* a refusal (or a rough point) is never the end: the other way in stands under it, the address or a map link typed into a new spot */
      if(draft.hereFail){ var lk=el('button','amb-pill amb-pill--quiet ospot__add',tw('sh.pinLink')); lk.type='button'; lk.id='spLink'; lk.setAttribute('data-k','spotlink');
        lk.addEventListener('click',function(){ spotOpen(null); }); fs.appendChild(lk); } }
    /* after a refusal or a rough point, Type the address or a map link stands in Add a spot's place, so one pill opens a new spot */
    if(rows.length<SPOT_MAX||act){ if(!(act&&draft.spot)&&!(draft.hereFail&&!act)){ var add=el('button','amb-pill amb-pill--quiet ospot__add',tw('sp.add')); add.type='button'; add.id='spAdd'; add.setAttribute('data-k','spotadd');
      add.addEventListener('click',function(){ spotOpen(null); }); fs.appendChild(add); } }
    else { var full=el('p','amb-field__hint',tw('sp.full')); full.id='spFull'; fs.appendChild(full); }
    return fs;
  }
  function spotWhy(E){ return spotCut(E.label,24).length<2?tw('sp.whyName'):!draft.pin&&spotCut(E.addr,ADDR_MAX).length<5?tw('sp.whyAddr'):''; }
  function drawSpot(){
    var E=draft.spotEdit, B=osh.body;
    sheetHead(tw(E.id?'sp.editH':'sp.addH'),function(){ draft.step='form'; draft.pin=draft.spot?draft.spot.pt:null; draft.spotEdit=null; sheetDraw(); });
    var ni=el('input','amb-input'); ni.id='spName'; ni.type='text'; ni.maxLength=24; ni.value=E.label; ni.autocomplete='off'; ni.placeholder=tw('sp.namePh'); ni.setAttribute('data-k','spname');
    ni.addEventListener('input',function(){ E.label=ni.value; spotFoot(); });
    B.appendChild(ambField(tw('sp.name'),'spName',ni));
    slipKeyLoad();
    var af=el('div','amb-field opin'), al=el('label','amb-field__label',tw('sp.addr')); al.htmlFor='spAddr'; af.appendChild(al);
    var far=roughFar(draft.pin);
    if(draft.pin){
      /* either-or: a point taken stands in the address's place, with Remove to type one instead; a rough one says so, with Use my location again */
      af.appendChild(el('span','amb-field__hint',far?tw('sh.pinRough',{far:far}):tw(draft.pin.src==='gps'?'sh.pinOk':draft.pin.src==='pin'?'sh.pinOkFigures':'sh.pinOkLink')));
      var ec=spotCard(draft.pin,''); if(ec) af.appendChild(ec);
      if(far&&!act){ var again=el('button','amb-pill amb-pill--quiet',tw('sh.pinHere')); again.type='button'; again.id='oPinHere'; again.setAttribute('data-k','pinhere'); again.disabled=!!draft.pinBusy;
        again.addEventListener('click',pinHere); af.appendChild(again); }
      var off=el('button','amb-pill amb-pill--quiet',tw('sh.pinOff')); off.type='button'; off.id='oPinOff'; off.setAttribute('data-k','pinoff');
      off.addEventListener('click',function(){ pinTurn++; draft.pinBusy=false; draft.pin=null; draft.pinMsg=''; sheetDraw(); });
      af.appendChild(off);
    } else {
      var ai=el('textarea','amb-input'); ai.id='spAddr'; ai.rows=3; ai.maxLength=ADDR_MAX; ai.value=E.addr; ai.autocomplete='street-address'; ai.placeholder=tw('sp.addrPh'); ai.setAttribute('data-k','spaddr');
      ai.addEventListener('input',function(){
        /* what they type or paste is their choice: a read still on its way, or one waiting on an Allow, is let go, so it never replaces
           the address or link they gave */
        pinTurn++;
        if(draft.pinBusy||draft.pinMsg){ draft.pinBusy=false; draft.pinMsg=''; var hb=document.getElementById('oPinHere'), hh=document.getElementById('spHint');
          if(hb) hb.disabled=false; if(hh) hh.textContent=tw('sh.pinHint'); }
        var p=pinRead(ai.value);
        if(p){ draft.pin=p; draft.pinMsg=''; E.addr=''; sheetDraw(); return; }
        E.addr=ai.value; spotFoot(); });
      ai.addEventListener('change',function(){ var v=String(ai.value||'').trim(); if(/https?:[/][/]/i.test(v)&&!pinRead(v)){ draft.pinMsg=tw('sh.pinLater'); var h=document.getElementById('spHint'); if(h) h.textContent=draft.pinMsg; } });
      af.appendChild(ai);
      /* Order as them offers no location in the editor either: the owner's phone is not where they are */
      if(!act){ var here=el('button','amb-pill amb-pill--quiet',tw('sh.pinHere')); here.type='button'; here.id='oPinHere'; here.setAttribute('data-k','pinhere'); here.disabled=!!draft.pinBusy;
        here.addEventListener('click',pinHere); af.appendChild(here); }
    }
    var hint=el('span','amb-field__hint',draft.pinMsg||(far?preciseWay()+' '+tw('sh.pinRoughEd'):tw('sh.pinHint'))); hint.id='spHint'; af.appendChild(hint);
    B.appendChild(af);
    if(E.id&&!E.once){ var rm=el('button','amb-action amb-action--danger spremove',tw('sp.remove')); rm.type='button'; rm.id='spRemove'; rm.setAttribute('data-k','spremove');
      rm.addEventListener('click',function(){ var L=spotsRead()||[]; spotsWrite(L.filter(function(s){ return s.id!==E.id; }));
        if(draft.spot&&draft.spot.id===E.id){ draft.spot=null; draft.place=''; }
        draft.pin=draft.spot?draft.spot.pt:null; draft.spotEdit=null; draft.step='form'; sheetDraw(); });
      B.appendChild(rm); }
    spotFoot();
  }
  function spotFoot(){
    var E=draft.spotEdit, F=osh.foot; F.textContent='';
    var why=spotWhy(E); F.appendChild(el('p','amb-field__hint ototal',why||tw('sh.pinHint')));
    var go=el('button','amb-pill amb-pill--block',tw('sp.use')); go.type='button'; go.id='spUse'; go.disabled=!!why; go.setAttribute('data-k','spuse');
    go.addEventListener('click',function(){
      if(spotWhy(E)) return;
      var pt=draft.pin&&spotPt(draft.pin)?draft.pin:null;
      var s={id:E.id||mintRid(), label:spotCut(E.label,24), addr:pt?'':spotCut(E.addr,ADDR_MAX), pt:pt, leave:leaveCut(E.leave)};
      /* kept on this phone by itself; Order as them keeps none on his */
      var kept=false;
      var L=act?null:spotsRead();   /* a store that cannot be read is not written: the spot serves this order alone */
      if(L){ var at=-1; L.forEach(function(x,i){ if(x.id===s.id) at=i; });
        if(at>=0) L[at]=s; else if(L.length<SPOT_MAX) L.push(s);
        kept=(at>=0||L.indexOf(s)>=0)&&spotsWrite(L); }
      if(!kept) s.once=true;
      spotPick(s); draft.spotEdit=null; draft.step='form'; sheetDraw(); });
    F.appendChild(go); F.hidden=false;
  }
  /* what is sealed for a delivery: the point or link as read, else the address as typed (src 'addr'), with the spot's name beside it.
     The name also travels in the clear as the order's place; the address never does. */
  function pinOf(){
    var s=draft.spot, label=s&&s.label||'', addr=s&&s.addr||'', p=null;
    if(draft.pin){ p=Object.assign({},draft.pin); if(label) p.label=label; }
    else if(addr){ p={addr:addr, src:'addr'}; if(label) p.label=label; }
    var lv=leaveCut(draft.leave); if(p&&lv) p.leave=lv;
    return p;
  }
  function pinSeal(p){ return slipSeal(SLIPKEY,new TextEncoder().encode(JSON.stringify(Object.assign({v:1, at:new Date().toISOString()},p))),'salt-pin v1'); }
  function whereHint(){
    return tw(draft.placeWas&&String(draft.place||'').trim()===draft.placeWas?'sh.whereSame':'sh.where');
  }
  function drawForm(){
    sheetHead(tw(draft.pool?'hp.h':draft.amend?'ord.amend':actMsg?'sh.msgH':'sh.new'));
    var ff=ffNow(), S=soldFor(ff), B=osh.body;
    if(actMsg) msgHead(B);
    if(draft.amend){ var original=oFind(draft.amend); S=S.filter(function(p){ return original&&p.product===original.product; }); }
    /* a list that came back with nothing priced (a 409, then Change) leaves nothing to pick: the Order tab's own line */
    if(!S.length){ B.appendChild(el('p','lead',noOrderLine())); return; }
    /* V4b: a size no longer on the list leaves the sheet; with one product on the list a size is always chosen, as before */
    if(!draft.pick) draft.pick={};
    /* a size leaves the sheet only when neither reading of the list prices it, so choosing a friend never drops what his own figures hold; quotes() skips what the chosen reading cannot price */
    Object.keys(draft.pick).forEach(function(k){ if(!oCanPick(k,draft.pick[k],false)&&!oCanPick(k,draft.pick[k],true)) delete draft.pick[k]; });
    if(draft.amend&&S.length===1&&!picked()) draft.pick[S[0].product]=String(S[0].sizes[0].q);
    /* AN ASSOCIATE IS ASKED WHO IT IS FOR, FIRST (a last field is easy to pass). Nothing is
     chosen for them: Review waits for the answer, and every order asks again. Nobody else is asked. */
    if(assoc) B.appendChild(oChoice(tw('sh.whoFor'),[['me',tw(act?'sh.actMe':'sh.me')],['friend',tw('sh.friend')]],draft.forFriend==null?'':(draft.forFriend?'friend':'me'),'for',
      function(v){ draft.forFriend=(v==='friend'); sheetDraw(); },draft.forFriend==null));
    /* plan version 4, part 3e: ON ORDER AS THEM, WHICH OF THEIR CUSTOMERS, by code off the Desk's roster (Record's own list, stmt/owner.js actParties),
       or Not named; never on their own page, which knows no code */
    if(act&&assoc&&draft.forFriend&&!draft.amend&&!draft.pool){
      if(actBuyers===null&&typeof actParties==='function'){ actBuyers=[]; actParties().then(function(l){ actBuyers=l||[]; if(draft.step==='form') sheetDraw(); }); }
      var bs=el('select','amb-input'); bs.id='oBuyer'; bs.setAttribute('data-k','buyer');
      var bn=el('option',null,tw('sh.buyerNone')); bn.value=''; bs.appendChild(bn);
      (actBuyers||[]).forEach(function(code){ var op=el('option',null,code); op.value=code; bs.appendChild(op); });
      bs.value=(actBuyers||[]).indexOf(draft.buyer)>=0?draft.buyer:'';
      bs.addEventListener('change',function(){ draft.buyer=bs.value; });
      var bw=el('span','amb-select'); bw.appendChild(bs); bw.appendChild(ambIcon('chevron','amb-icon--sm'));
      var bf=el('label','amb-field'); bf.appendChild(el('span','amb-field__label',tw('sh.buyer'))); bf.appendChild(bw); B.appendChild(bf);
    }
    /* a group order asks nothing more: its size and its way are fixed, and Review follows the answer an associate gives */
    if(draft.pool){ formFoot(); return; }
    /* V4b: EVERY PRODUCT ON THEIR LIST, EACH WITH ITS SIZES, a size of each they want. A
       product is its mark in the legend (named by its shape); a chosen size tapped again comes off the sheet */
    var U=oUsual();
    if(!draft.amend){ sheetLines(B); if(actMsg&&actMsg.direct){ var mu=el('button','amb-pill amb-pill--quiet amb-pill--block',tw('sh.msgUnits')); mu.type='button'; mu.id='oMsgUnits'; mu.setAttribute('data-k','msgunits'); mu.addEventListener('click',msgShop); B.appendChild(mu); } }
    else S.forEach(function(P,i){
      var fs=el('fieldset','amb-options'), lg=el('legend','amb-field__label'), cur=draft.pick[P.product];
      lg.appendChild(markThumb(P.product,'sm')); lg.appendChild(shapeName(P.product,'pmark__name'));
      fs.appendChild(lg);
      P.sizes.forEach(function(x){
        var lab=el('label','amb-option'), r=el('input','amb-vh amb-option__input'), on=cur!=null&&String(x.q)===String(cur);
        /* by position: a product's word never reaches the page, an attribute included */
        r.type='radio'; r.name=i?'osize'+i:'osize'; r.value=String(x.q); r.checked=on;
        r.setAttribute('data-k',(i?'size'+i:'size')+':'+x.q);
        r.addEventListener('change',function(){ draft.pick[P.product]=String(x.q); sheetDraw(); });
        /* a tap on the size already chosen takes the line off; one product on the list always keeps its size */
        r.addEventListener('click',function(){ if(on&&S.length>1){ delete draft.pick[P.product]; sheetDraw(); } });
        var mk=el('span','amb-option__mark'); mk.setAttribute('aria-hidden','true'); var ti=el('span','amb-option__title',unitsOf(x.q,P.unit));
        lab.appendChild(r); lab.appendChild(mk); lab.appendChild(ti);
        if(U&&U.product===P.product&&String(U.q)===String(x.q)) lab.appendChild(el('span','amb-option__sub',tw('sh.usual')));
        lab.appendChild(el('span','amb-option__figure',rm(x.price))); fs.appendChild(lab);
      });
      if(gridOf(P)&&!draft.amend) fs.appendChild(anyField(P,i,cur));
      B.appendChild(fs);
    });
    /* V5b2: the sheet picked so far, one verdict, said once under the sizes */
    var qsNow=quotes(); if(advanceLikely(qsNow.map(function(x){ return x.total; }))){ B.appendChild(pNote(tw('sh.prepay',{c:rm(ceilingRM())}),'advLikely')); }
    B.appendChild(oChoice(tw(act?'sh.actHow':'sh.reach'),[['collect',tw(act?'sh.actToMe':'sh.collect')],['deliver',tw(act?'sh.actToThem':'sh.deliver')]],draft.mode,'mode',
      function(v){ draft.mode=v; sheetDraw(); },!draft.mode));
    /* plan version 3: HANDED OVER AND PAID NOW, his alone on Order as them, for a collected order: a settings row with its switch, as This device's */
    if(act&&draft.mode==='collect'&&!draft.amend&&!draft.pool){
      var nl=el('div','amb-settings'), nu=el('ul','amb-settings__list'), ni0=el('li'), nr=el('label','amb-setting'), nh=el('span','amb-setting__name',tw('sh.actNow')); nh.id='oNowH';
      var nw=el('input','amb-switch'); nw.type='checkbox'; nw.id='oNow'; nw.setAttribute('role','switch'); nw.checked=!!draft.now; nw.setAttribute('aria-checked',String(!!draft.now));
      nw.setAttribute('aria-labelledby','oNowH'); nw.setAttribute('data-k','now');
      nw.addEventListener('click',function(){ draft.now=!draft.now; sheetDraw(); });
      nr.appendChild(nh); nr.appendChild(nw); ni0.appendChild(nr); nu.appendChild(ni0); nl.appendChild(nu); B.appendChild(nl);
      /* THE DAY OF THE SALE, only with it on, so its handover and payment take the same day: today, or a day
       back to 30 days and 21 Oct 2026 at the earliest; the Desk holds it to the book's newest lot too */
      if(draft.now){
        var oi=el('input','amb-input'); oi.id='oOn'; oi.type='date'; oi.max=todayKL(); oi.min=klPlus(-30)>'2026-10-21'?klPlus(-30):'2026-10-21';
        oi.value=draft.on||todayKL(); oi.setAttribute('data-k','on');
        var onSet=function(){ draft.on=oi.value; };
        oi.addEventListener('input',onSet); oi.addEventListener('change',onSet);
        B.appendChild(ambField(tw('sh.actOn'),'oOn',oi,el('span','amb-field__hint',tw('sh.actOnHint'))));
      }
    }
    /* a delivery says roughly where it is going, in his words a general location; never an address */
    /* saved spots stay on their phone (Batch C), so Order as them asks the area and the exact spot afresh and keeps none on his */
    var SL=draft.mode==='deliver'&&!draft.pool&&!draft.amend?(act?[]:spotsRead()||[]):null;
    /* with one spot saved there is nothing to choose between, so it is picked (his report that Deliver would not
       progress: Review waited on a tap nothing asked for); two or more still open with none picked (Batch C, his answer 4) */
    if(SL&&SL.length===1&&!draft.spot) spotPick(SL[0]);
    /* To your last place and Order again pick the one saved spot at that place, once; a tap that promised nothing picks nothing */
    if(SL&&draft.startPlace){ var hit=!draft.spot?SL.filter(function(s){ return s.label===draft.startPlace; }):[]; if(hit.length===1) spotPick(hit[0]); draft.startPlace=''; }
    if(SL){ slipKeyLoad(); B.appendChild(spotList(SL)); B.appendChild(leaveField()); }   /* a spot's address or point is sealed at Place, so the key is asked for here too */
    else if(draft.mode==='deliver'){
      var wi=el('input','amb-input'); wi.id='oWhere'; wi.type='text'; wi.maxLength=60; wi.value=draft.place||''; wi.autocomplete='off';
      wi.placeholder=tw('sh.wherePh'); wi.setAttribute('data-k','where');
      var wh=el('span','amb-field__hint',whereHint());
      wi.addEventListener('input',function(){ draft.place=wi.value; wh.textContent=whereHint(); formFoot(); });
      B.appendChild(ambField(tw('sh.whereTo'),'oWhere',wi,wh));
      /* an amendment keeps the spot the order was placed with; one that has none (a collection turned to a delivery) says the way to give it,
         since a change carries no spot (the whole fix, a spot on a change, is the Worker's, still to do) */
      if(draft.amend&&draft.pinKept) B.appendChild(el('p','amb-field__hint',tw('sh.pinKept')));
      else if(draft.amend&&!act){ var anp=el('p','amb-field__hint',tw('sh.amendNoPt')); anp.id='oAmendNoPt'; B.appendChild(anp); }
    }
    /* A DELIVERY asks for a time: as soon as it can, or a day and an hour of it, each open now; an hour no longer open (the clock moved,
       or the hours) is asked again. What it says under it is winSay's */
    if(draft.mode==='deliver'){
      winFullRead();
      var WO=winOpen(), own=draft.amend&&draft.ownSlot;
      /* an amendment keeps the order's own hour while it is still to end, begun or not; one placed before a delivery was by the hour holds
         four, which the Worker no longer writes, so its hour is asked again */
      if(own&&+winPart(own.span,1).slice(0,2)-+own.slot.slice(11,13)>1) own=null;
      if(own&&!WO.some(function(n){ return n.slot===own.slot; })
        &&Date.parse(winDay(own.slot)+'T00:00:00Z')+(+own.slot.slice(11,13)-7)*3600000>Date.now()) WO.unshift(own);
      if(draft.slot&&!WO.some(function(n){ return n.slot===draft.slot; })){ draft.slot=''; draft.byHour=true; }
      B.appendChild(oChoice(tw(act?'sh.actWhen':'sh.when'),[['soon',tw('sh.soon')],['hour',tw('sh.winHour')]],winWay(),'win',
        function(v){ draft.byHour=v==='hour'; draft.asap=v==='soon'; draft.slot=''; draft.slotDay=''; sheetDraw(); },!winWay()));
      if(draft.byHour||draft.slot){
        if(!WO.length) B.appendChild(el('p','amb-field__hint',tw('sh.winNone')));
        else{
          var dys=[]; WO.forEach(function(n){ var d=winDay(n.slot); if(dys.indexOf(d)<0) dys.push(d); });
          var dAt=draft.slot?winDay(draft.slot):dys.indexOf(draft.slotDay)>=0?draft.slotDay:dys[0];
          var pick=function(id,k,label,list,cur,set){
            var s=el('select','amb-input'), w=el('span','amb-select'); s.id=id; s.setAttribute('data-k',k);
            list.forEach(function(x){ var op=el('option',null,x[1]); op.value=x[0]; s.appendChild(op); }); s.value=cur;
            s.addEventListener('change',function(){ set(s.value); sheetDraw(); }); w.appendChild(s); w.appendChild(ambIcon('chevron','amb-icon--sm'));
            B.appendChild(ambField(label,id,w));
          };
          pick('oDay','winday',tw('sh.winDay'),dys.map(function(d){ return [d,ymdDay(d)]; }),dAt,function(v){ draft.slotDay=v; draft.slot=''; });
          pick('oHour','winhour',tw('sh.winTime'),[['',tw('sh.winPick')]].concat(WO.filter(function(n){ return winDay(n.slot)===dAt; }).map(function(n){ return [n.slot,tw(winFull.indexOf(n.slot)>=0?'sh.winAtFull':'sh.winAt',{a:winPart(n.span,0), b:winPart(n.span,1)})]; })),
            draft.slot||'',function(v){ draft.slot=v; draft.slotDay=dAt; });
        }
      }
      var cho=WO.filter(function(n){ return n.slot===draft.slot; })[0];
      B.appendChild(el('p','amb-field__hint',winSay(cho)));
    } else
    /* when they want it, as soon as it can come unless they pick a day */
    B.appendChild(oChoice(tw(act?'sh.actWhen':'sh.when'),[['soon',tw('sh.soon')],['day',tw('sh.onDay')]],draft.when==='day'?'day':'soon','when',
      function(v){ draft.when=v; sheetDraw(); }));
    if(draft.mode!=='deliver'&&draft.when==='day'){
      var di=el('input','amb-input'); di.id='oWant'; di.type='date'; di.min=klPlus(1); di.max=klPlus(WANT_DAYS); di.value=draft.wantBy||'';
      di.setAttribute('data-k','want');
      di.addEventListener('input',function(){ draft.wantBy=di.value; formFoot(); });
      di.addEventListener('change',function(){ draft.wantBy=di.value; formFoot(); });
      B.appendChild(ambField(tw('sh.wantBy'),'oWant',di,el('span','amb-field__hint',tw('sh.wantHint',{n:WANT_DAYS}))));
    }
    /* a line with it, never required; it opens the order's thread. Folded until it is wanted */
    if(act){ /* his words reach them on the order's thread, which the Desk checks */ }
    else if(!draft.amend&&(draft.noteOpen||String(draft.say||'').trim())){
      var ni=el('input','amb-input'); ni.id='oSay'; ni.type='text'; ni.maxLength=140; ni.value=draft.say||''; ni.autocomplete='off';
      ni.placeholder=tw('sh.notePh'); ni.setAttribute('data-k','say');
      ni.addEventListener('input',function(){ draft.say=ni.value; });
      B.appendChild(ambField(tw('sh.note'),'oSay',ni));
    } else if(!draft.amend) {
      var an=el('button','amb-pill amb-pill--quiet amb-pill--block',tw('sh.addNote')); an.type='button'; an.id='oAddNote'; an.setAttribute('data-k','addnote');
      an.addEventListener('click',function(){ draft.noteOpen=true; sheetDraw(); var f=document.getElementById('oSay'); if(f) try{ f.focus(); }catch(e){} });
      B.appendChild(an);
    }
    formFoot();
  }
  /* typed in units, read off the grid as it is typed, its figure and its rate said under it */
  /* why a size is not on the grid: its steps, or, where the grid carries multiples, which sizes it takes */
  function offWhy(g,q){ return g.multiples&&g.multiples.length?tw('e.offMult',{l:g.multiples.join(tw('w.or'))}):g.only&&g.only.length&&+q<=g.max+1e-9?tw('e.offOnly'):tw('e.offStep',{s:g.step, n:g.min}); }
  function anyHint(P,v){ var g=gridOf(P), q=+v, t=v===''?null:priceAt(P,q);
    if(v===''||!(q>0)) return g.multiples&&g.multiples.length?tw('sh.anyMult',{l:g.multiples.join(tw('w.or')), m:g.max}):g.only&&g.only.length?tw('sh.anyOnly',{m:g.max}):tw('sh.anyHint',{n:g.min, s:g.step, m:g.max});
    if(t!=null) return tw('sh.anyAt',{rm:rm(t), u:rm(+(t/q).toFixed(2))});
    if(overMax(P,q)) return tw('sh.anyOver',{m:g.max});
    if(q>ASK_CAP) return tw('sh.anyCap',{n:ASK_CAP});
    return offWhy(g,q); }
  function anyField(P,i,cur){
    var onB=cur!=null&&(P.sizes||[]).some(function(x){ return String(x.q)===String(cur); }), g=gridOf(P);
    var ai=el('input','amb-input'); ai.id='oAny'+i; ai.type='number'; ai.inputMode='decimal';
    ai.min=String(g.min); ai.step=String(g.step); ai.autocomplete='off'; ai.setAttribute('data-k','any:'+i);
    ai.value=cur!=null&&!onB?String(cur):'';
    var ah=el('span','amb-field__hint',anyHint(P,ai.value));
    ai.addEventListener('input',function(){ var v=String(ai.value||'').trim(), q=+v;
      if(v!==''&&q>0&&(priceAt(P,q)!=null||overMax(P,q))) draft.pick[P.product]=String(+q.toFixed(6));
      else if(draft.pick[P.product]!=null&&!(P.sizes||[]).some(function(x){ return String(x.q)===String(draft.pick[P.product]); })) delete draft.pick[P.product];
      ah.textContent=anyHint(P,v); formFoot(); });
    ai.addEventListener('change',function(){ sheetDraw(); });
    var af=ambField(tw('sh.any'),'oAny'+i,ai,ah); af.classList.add('oany'); return af;
  }
  /* the foot alone, so typing a place never redraws the field under the thumb */
  function formFoot(){
    bsFromPick();
    var F=osh.foot; F.textContent='';
    if(!draft.amend&&!draft.pool&&!quotes().length){ var dn=el('button','amb-pill amb-pill--block',tw('sh.done')); dn.type='button'; dn.id='oDone'; dn.setAttribute('data-k','done');
      dn.addEventListener('click',sheetDismiss); F.appendChild(dn); F.hidden=false; return; }
    var qs=quotes(), why=formWhy(), t=el('div','ototal'), sum=0;
    qs.forEach(function(x){ sum+=x.total; });
    var fco=creditOff(+sum.toFixed(2));
    var st=hStat(why||(fco.any&&qs.length?tw('sh.creditOff',{c:rm(fco.c), p:rm(fco.pay)}):tw(draft.mode==='deliver'?'sh.plusDeliv':'sh.toCollect')),qs.length?rm(+sum.toFixed(2)):'');
    /* the figure leads, the words under it (the stat's label stands above its value, so the two swap places) */
    st.insertBefore(st.lastChild,st.firstChild); t.appendChild(st);
    F.appendChild(t);
    var go=el('button','amb-pill amb-pill--block',tw('sh.review')); go.type='button'; go.id='oGo'; go.setAttribute('data-k','review');
    /* never greyed; not ready, it says so to a reader and a tap goes to what is missing */
    if(why) go.setAttribute('aria-disabled','true');
    go.addEventListener('click',function(){ if(formWhy()) formShow(); else reviewSheet(); });
    F.appendChild(go); F.hidden=false;
  }
  /* REVIEW FREEZES THE ORDER. The check draws from this copy and Place sends this copy, so what is placed is what
     was shown; the request id is minted with it, and a retry of Place is the same order under the same id */
  function reviewSheet(){
    var qs=quotes(); if(!qs.length||formWhy()) return;
    if(draft.mode==='deliver'&&!draft.pool&&!draft.amend) leaveKeep();
    var ff=!!(assoc&&draft.forFriend);
    /* V4b: a line a product, each its own request id; two or more share the sheet's id, which Place sends with each */
    draft.check={lines:qs.map(function(qt){ return {product:qt.p.product, unit:qt.p.unit||'unit', q:qt.q, total:qt.total, rate:qt.unit, rid:mintRid(), over:!!qt.over,
        /* S4 4.4: the price as shown, for a moved list to be told against; placed, the order Place made of it */
        shown:qt.total, was:null, gone:false, placed:''}; }),
      amend:draft.amend||'', sheet:draft.pool?'':draft.sheetKeep||(qs.length>1?mintRid():''), mode:draft.pool?'collect':draft.mode,
      place:draft.mode==='deliver'&&!draft.pool?String(draft.place||'').trim():'', say:draft.pool?'':String(draft.say||'').trim(), forFriend:ff,
      pool:draft.pool||'', againOf:draft.amend||draft.pool?'':draft.againOf||'', againProd:draft.againProd||'',
      wantBy:draft.mode!=='deliver'&&draft.when==='day'&&wantOk(draft.wantBy)&&!draft.pool?draft.wantBy:'',
      /* a delivery's window, with the span it was offered at, for the check to say */
      slot:draft.mode==='deliver'&&!draft.pool?draft.slot||'':'', span:'',
      /* the exact spot as read, sealed at Place; an amendment's is the order's own, kept by the Worker */
      pin:draft.mode==='deliver'&&!draft.pool&&!draft.amend?pinOf():null, pinKept:draft.mode==='deliver'&&!!draft.amend&&!!draft.pinKept, pinSealed:null,
      /* plan version 4: his day of the sale (a past day only) and their customer, frozen with the rest */
      on:act&&draft.now&&draft.mode==='collect'&&!draft.amend&&!draft.pool&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(draft.on||'')&&draft.on!==todayKL()?draft.on:'',
      buyer:act&&ff&&!draft.amend&&!draft.pool&&draft.buyer?draft.buyer:'',
      /* S4 4.4: the stamp of the list these prices were read from */
      digest:(prices&&prices.digest)||''};
    /* from the list the form drew: the open windows, and an amendment's own window kept while it is still to end */
    if(draft.check.slot){ var cs=winOpen().concat(draft.amend&&draft.ownSlot?[draft.ownSlot]:[]).filter(function(n){ return n.slot===draft.check.slot; })[0]; draft.check.span=cs?cs.span:''; }
    quoteSend(draft.check);
    draft.step='check'; draft.snote=''; sheetDraw();
  }
  /* BAND VERSION 2: what the check shows is recorded, once a sheet and set of lines, fire and forget. Never on Order as them, a practice
     account, an amendment or a group order, and never a word on the sheet: a refusal or a lost request is not their business. */
  function quoteSend(c){
    try{
      if(!c||act||c.amend||c.pool||!session||TESTS.indexOf(user)>=0) return;
      var ls=[]; c.lines.forEach(function(l){ if(!l.over&&l.total>0&&l.q>0) ls.push({b:l.product,q:l.q,p:l.total}); });
      if(!ls.length||ls.length>10) return;
      if(!draft.qSheet) draft.qSheet=mintRid();
      var sg=draft.qSheet+JSON.stringify(ls); if(draft.qSig===sg) return; draft.qSig=sg;
      fetch('/quote',{method:'POST',cache:'no-store',headers:{'X-Stmt-Session-Token':session,'content-type':'application/json'},body:JSON.stringify({sheet:draft.qSheet,lines:ls})}).catch(function(){});
    }catch(e){}
  }
  function sheetSum(c){ var t=0; c.lines.forEach(function(l){ t+=l.total; }); return +t.toFixed(2); }
  /* S4 4.4: THE LIST MOVED BETWEEN REVIEW AND PLACE. The Worker compares the stamp Place carried with the account's own
     and, where they differ, answers 409 with the list as it stands, sealed; it is opened here with the key the page
     already holds. The check then shows this size at the new figure beside the one they were shown, and Place becomes
     Place at that figure, one tap; nothing is placed until it is tapped. The page compares nothing and prices nothing:
     it reads the figure off the list. A price that did not move for this size keeps the check as it was, with the new
     stamp. A new figure is a different order, so it takes a new request id. */
  async function pricesMoved(envl){
    var c=draft.check, k=prices&&prices._k, fresh=null;
    try{ fresh=(k&&envl)?await openList(k,envl):null; }catch(e){ fresh=null; }
    if(!c) return;
    /* the list as the account holds it now, or none where it holds none (or none this key opens), which is what a
       sign-in would show; with nothing left to order, the check says so and Place is held, where "open your prices
       again" reopened the same list and met the same refusal */
    prices=fresh; booksCut(prices); drawPrices(); drawOrder();
    if(!sold().length){ c.shut=true; draft.snote=noOrderLine(); return; }
    c.digest=fresh.digest||'';
    /* V4b: each line still to place is read again; a line Place already has is the order it made, and is left alone */
    var moved=false, gone=false;
    c.lines.filter(function(l){ return !l.placed; }).forEach(function(l){
      var P=(fresh.products||[]).filter(function(x){ return x.product===l.product&&x.sizes&&x.sizes.length; })[0];
      P=forWho(P,!!(assoc&&c.forFriend));   /* a friend's line is read again at the friend's figure */
      var zt=P?priceAt(P,l.q):null;
      if(l.over&&P&&overMax(P,l.q)){ l.gone=false; l.was=null; return; }
      if(zt==null){ l.gone=true; l.was=null; gone=true; return; }
      l.gone=false; l.over=false;
      if(Math.abs(zt-l.total)>0.004){ l.total=zt; l.rate=+(zt/l.q).toFixed(2); l.rid=mintRid(); moved=true; }
      l.was=Math.abs(l.total-l.shown)>0.004?l.shown:null;
    });
    if(!moved&&!gone) draft.snote=c.lines.length===1?tw('sh.stillAt',{rm:rm(c.lines[0].total)}):tw('sh.stillAtAll',{rm:rm(sheetSum(c))});
  }
  /* S4 4.6: FIVE OPEN ORDERS ARE SAID BEFORE THE FORM, not after it. The Worker refuses a sixth (MAX_OPEN in
     stmt/orders.js, carried here), and the refusal used to come after the form was filled and checked. With five open the
     sheet opens on the limit instead, naming the open orders, each with Cancel where the goods have not moved, and moves on
     to the form of its own accord once one is cancelled or finishes. */
  /* the limit is said in words, off the code's own MAX_OPEN ("Five open orders is the most"); past ten there is no word */
  function numWord(n){ return has('en','num.'+n)?tw('num.'+n):String(n); }
  function limitLine(){ return tw('sh.limit',{n:numWord(OMAX)}); }
  function drawLimit(){
    sheetHead(tw('sh.new'));
    var B=osh.body, open=oLive();
    var say=pNote(limitLine(),'',true); say.setAttribute('role','status'); B.appendChild(say);
    var rows=open.map(function(o){
      /* the order as a row: its mark, its size, its own word (stage 5's stateWord over oWord) and its figure; goods handed over in part keep an order open at
         ready, so they read as the banner's part word, never Ready over "part of it is with you" */
      var mv=+o.moved||0, part=mv>0&&!movedAll(o), dl=o.mode==='deliver';
      var sub=el('span'); sub.appendChild(document.createTextNode((part?tw(dl?'st.partDelivered':'st.partCollected'):stateWord(o))+DOT));
      sub.appendChild(document.createTextNode(+o.moved>0?tw(!part?'sh.withYou':(+o.paid||0)<(+o.total||0)+(+o.delivery||0)-0.004?'sh.partOwed':'sh.part'):tw('sh.placed',{t:Dd(stamp,o.at)})));
      var r=hRow({tag:'li', thumb:markThumb(o.product,'md'), title:bookTitle(o.product,o.qty,oUnit(o)), sub:sub, pace:orderPace(o), amount:rm(o.total+(+o.delivery||0))});
      if(!(+o.moved>0)){
        var tr=r.querySelector('.amb-row__trail')||r.appendChild(el('span','amb-row__trail'));
        var cb=el('button','amb-pill amb-pill--quiet amb-pill--sm',tw('ord.cancel')); cb.type='button'; cb.setAttribute('data-k','cancel:'+o.id); cb.setAttribute('data-yn','limit:'+o.id);
        cb.addEventListener('click',function(){ limitCancel(o,cb); }); tr.appendChild(cb);
      }
      return r;
    });
    var L=hUl(rows);
    open.forEach(function(o,i){ if(draft.limTap&&draft.limTap.id===o.id) L.children[i].appendChild(statusLine(draft.limTap.t)); });
    B.appendChild(L);
  }
  /* each Cancel here asks in a Sheet over the list, restating that order; its yes is the request it always sent */
  function limitCancel(o,cb){
    ynCancel(oFind(o.id)||o, cb, 'limit:'+o.id, async function(){
      var mine=ticket, r=await api('/orders/'+encodeURIComponent(o.id)+'/cancel',{rid:ridFor(o.id+':cancel','')});
      if(mine!==ticket) return;
      if(r.body.ok) ridDone(o.id+':cancel');
      draft.limTap=r.body.ok?null:{id:o.id, t:wErr(r.body,'ord.notCancelled')};
      await loadOrders(); if(mine!==ticket) return;
      drawOrder(); sheetDraw();
    });
  }
  /* a group order's Join: the sheet opens on the pool's own product and size; one who is asked who it is for (an associate) answers
     that first, anyone else is at the check at once, where Join sends it */
  function poolOpen(p,opener){
    if(!oSoldHas(p.product,p.q)) return;
    draft.mode='collect'; draft.place=''; draft.say=''; draft.noteOpen=false; draft.when='soon'; draft.wantBy='';
    if(assoc) draft.forFriend=null;
    sheetOpen(p.product,p.q,opener,null,p.id);
    if(osh&&draft.step==='form'&&!formWhy()) reviewSheet();
  }
  function toForm(){ dropPlaced(true); draft.step='form'; draft.check=null; draft.snote=''; sheetDraw(); }
  function drawCheck(){
    var c=draft.check, B=osh.body, one=c.lines.length===1, a=c.lines[0];
    /* V5b2: one forecast for the sheet, every line still on the list counted at its goods */
    var lk=advanceLikely(c.lines.filter(function(l){ return !l.gone; }).map(function(l){ return l.total; }));
    sheetHead(tw(c.pool?'hp.h':c.amend?'ord.amendReview':actMsg?'sh.msgH':'sh.check'),c.pool&&!assoc?sheetDismiss:toForm);
    if(actMsg) msgHead(B);
    if(c.amend) B.appendChild(pNote(tw('ord.amendAsk')));
    if(c.pool) B.appendChild(pNote(tw('hp.ask',{q:unitsOf(a.q,a.unit)})));
    if(c.amend&&(hoursError||counterHours&&!counterHours.open))
      B.appendChild(pNote(tw(hoursError?'hours.unavailable':'hours.closed')));
    /* what is ordered leads the check, each line its mark and size, a row a line. The system's Row and Settings; a line
     placed says so, a price in advance says so, and a basket's line can come off */
    var rmOk=!one&&draft.src==='basket'&&!c.amend&&!c.pool&&!draft.busy&&!c.lines.some(function(l){ return l.placed; });
    var LR=hUl(c.lines.map(function(l){
      var r=hRow({tag:'li', thumb:markThumb(l.product,'md'), title:bookTitle(l.product,l.q,l.unit), sub:one?(actMsg&&msgIs(l)?tw('sh.msgRead'):''):l.placed?tw('sh.lineSent'):lk?tw('sh.inAdvance'):'', amount:one?'':rm(l.total)});
      if(rmOk){ var tr=r.querySelector('.amb-row__trail')||r.appendChild(el('span','amb-row__trail'));
        var rb=el('button','amb-pill amb-pill--quiet amb-pill--sm bkrm',tw('bk.remove')); rb.type='button'; rb.setAttribute('data-k','rm:'+c.lines.indexOf(l));
        rb.appendChild(el('span','amb-vh',' '+pshape(l.product)+' '+unitsOf(l.q,l.unit)));
        rb.addEventListener('click',function(){ if(draft.busy||c.lines.some(function(x){ return x.placed; })) return;
          if(draft.pick) delete draft.pick[l.product]; bsDrop(l.product); bsPatch();
          if(picked()&&!formWhy()) reviewSheet(); else toForm(); });
        tr.appendChild(rb); }
      return r; }));
    B.appendChild(LR);
    var SL=el('ul','amb-settings__list');
    function checkRow(k,v,flag){ var li=el('li'), r=el('div','amb-setting'), val=el('span','amb-setting__value');
      r.appendChild(el('span','amb-setting__name',k));
      if(typeof v==='string') val.textContent=v; else val.appendChild(v);
      if(flag) val.appendChild(el('span','ofl',flag));
      r.appendChild(val); li.appendChild(r); SL.appendChild(li); }
    if(assoc) checkRow(tw('sh.for'),tw(c.forFriend?'sh.friend':act?'sh.actMe':'sh.me'));
    if(c.buyer) checkRow(tw('sh.buyer'),c.buyer);   /* plan version 4: his alone */
    if(c.on) checkRow(tw('sh.actOn'),ymdDay(c.on));
    if(one) checkRow(tw('sh.price'),a.over?tw('sh.askOnly'):rm(a.total),a.over?'':tw('sh.perUnit',{rm:rm(a.rate)}));
    else checkRow(tw('sh.total'),rm(sheetSum(c)));
    /* the goods, then their credit, then what they pay, never under 0; a delivery set at confirmation comes off it too */
    var cco=c.pool?{any:false}:creditOff(sheetSum(c));
    if(cco.any){ checkRow(tw(act?'sh.actCredit':'sh.credit'),'- '+rm(cco.c)); checkRow(tw(act?'sh.actPays':'sh.youPay'),rm(cco.pay),c.mode==='deliver'?tw('sh.youPayDeliv'):''); }
    checkRow(tw(act?'sh.actHow':'sh.how'),c.mode==='deliver'?tw('sh.deliveredTo',{p:c.place}):tw(!act?'sh.youCollect':actMsg&&actMsg.way==='last'?'sh.msgLast':'sh.actCollect'));
    if(c.mode==='deliver'&&(c.pin||c.pinKept)) checkRow(tw(c.pin&&c.pin.src==='addr'?'sp.addrRow':c.pin&&c.pin.src==='unit'?'od.sealed':'sh.pinRow'),tw('sh.pinShared'));
    if(c.mode==='deliver'&&c.pin&&c.pin.leave) checkRow(tw('sh.leaveRow'),c.pin.leave);
    if(c.mode==='deliver') checkRow(tw('sh.delivery'),tw('sh.setOnConfirm'));
    if(!c.pool&&c.mode==='deliver') checkRow(tw('sh.winRow'),c.slot&&c.span?tw('sh.winCheck',{d:ymdDay(winDay(c.slot)), a:winPart(c.span,0), b:winPart(c.span,1)}):tw('sh.soon'));
    else if(!c.pool) checkRow(tw('sh.wantBy'),c.wantBy?ymdDay(c.wantBy):tw('sh.soon'));
    if(one&&lk) checkRow(tw('sh.pay'),tw('sh.inAdvance'));
    if(c.say) checkRow(tw('sh.note'),c.say);
    var SG=el('div','amb-settings'); SG.appendChild(SL); B.appendChild(SG);
    if(actMsg) B.appendChild(el('p','amb-field__hint',tw('sh.msgFoot')));
    /* S4 4.4: a list re-struck since it was opened is said here, before anything is placed, and Place names the new figure;
       V4b: a line at a time, its mark leading when there are several */
    c.lines.forEach(function(l){
      if(l.was!=null){ var mv=pNote('','',true); mv.setAttribute('role','status');
        setW(mv.lastChild,one?'sh.moved':'sh.movedLine',{now:esch(rm(l.total)), was:esch(rm(l.was))}); if(!one) mv.lastChild.insertBefore(markLead(l.product,20),mv.lastChild.firstChild); B.appendChild(mv); }
      if(l.gone){ var gn=pNote(tw(one?'sh.gone':'sh.goneLine'),'',true);
        gn.setAttribute('role','status'); if(!one) gn.lastChild.insertBefore(markLead(l.product,20),gn.lastChild.firstChild); B.appendChild(gn); }
    });
    /* a pre-order note on each red line still to place; never beside his Handed over and paid now, which hands it over at once */
    if(!(act&&draft.now)) c.lines.forEach(function(l){ if(l.placed||l.gone) return; var pn=preNote(l.product,!one); if(pn) B.appendChild(pn); });
    /* V5b2: a sheet likely paid in advance is checked beside what that means, and that the desk confirms it */
    if(lk&&c.lines.some(function(l){ return !l.placed; })) B.appendChild(pNote(tw('sh.prepayP')));
    /* S4 4.9: a delivery is checked beside the one sentence that says how its charge is set */
    if(c.mode==='deliver') B.appendChild(pNote(tw('deliv')));
    /* one line, for themselves, asks for a price instead of placing at the list's. The check holds
       nothing to type into, so the figure of their own, optional, is its own step (drawAsk) */
    if(act&&draft.now&&c.mode==='collect'&&!c.amend&&!c.pool) B.appendChild(pNote(tw('sh.actNowCheck')));   /* plan version 3: said before Place */
    var canAsk=one&&!act&&!c.amend&&!c.pool&&!c.forFriend&&!a.placed&&!c.sheet;
    if(c.lines.some(function(l){ return l.over; })&&!canAsk) B.appendChild(pNote(tw('sh.askOne'),'',true));
    var F=osh.foot, was=c.lines.some(function(l){ return l.was!=null; }), gone=c.lines.some(function(l){ return l.gone; });
    var over=c.lines.some(function(l){ return l.over; });
    var pl=el('button','amb-pill amb-pill--block',c.pool?tw('hp.join'):c.amend?tw('ord.amendConfirm'):was?tw('sh.placeAt',{rm:rm(sheetSum(c))}):actMsg?tw('sh.msgPlace',{rm:rm(cco.any?cco.pay:sheetSum(c))}):tw('sh.place')); pl.type='button'; pl.id='oPlace';
    pl.disabled=!!draft.busy||gone||!!c.shut||over; pl.setAttribute('data-k','place');
    pl.addEventListener('click',function(){ oPlaceIt(false); }); if(!over) F.appendChild(pl);
    if(canAsk){ var ng=el('button','amb-pill amb-pill--block'+(over?'':' amb-pill--quiet'),tw('sh.ask')); ng.type='button'; ng.id='oAskGo';
      ng.disabled=!!draft.busy||gone||!!c.shut; ng.setAttribute('data-k','askgo');
      ng.addEventListener('click',function(){ draft.step='ask'; draft.snote=''; sheetDraw(); }); F.appendChild(ng); }
    var bk=el('button','amb-pill amb-pill--quiet amb-pill--block',tw('sh.change')); bk.type='button'; bk.id='oBack'; bk.disabled=!!draft.busy; bk.setAttribute('data-k','change');
    bk.addEventListener('click',c.pool&&!assoc?sheetDismiss:toForm); F.appendChild(bk);
    /* the answer is drawn beside Place, which is what was tapped */
    if(draft.snote) F.appendChild(statusLine(draft.snote));
  }
  /* NEGOTIATE's own step: what they ask a price for, a figure of their own if they want one (a number, nothing else), and
     Send; Change goes back to the check */
  function toCheck(){ draft.step='check'; draft.snote=''; sheetDraw(); }
  function drawAsk(){
    var c=draft.check, B=osh.body, a=c&&c.lines[0];
    if(!a){ toForm(); return; }
    sheetHead(tw('sh.askT'),toCheck);
    B.appendChild(hList([hRow({tag:'div', thumb:markThumb(a.product,'md'), title:bookTitle(a.product,a.q,a.unit)})]));
    B.appendChild(pNote(tw('sh.askHint')));
    var ki=el('input','amb-input amb-input--amount'); ki.id='oAsk'; ki.type='number'; ki.inputMode='decimal'; ki.min='0'; ki.step='0.01';
    ki.value=c.propose||''; ki.placeholder='0.00'; ki.autocomplete='off'; ki.setAttribute('data-k','ask');
    ki.addEventListener('input',function(){ c.propose=ki.value; });
    B.appendChild(ambField(tw('sh.askFig'),'oAsk',ki));
    var F=osh.foot;
    var go=el('button','amb-pill amb-pill--block',tw('sh.askSend')); go.type='button'; go.id='oAskSend'; go.disabled=!!draft.busy; go.setAttribute('data-k','asksend');
    go.addEventListener('click',function(){ oPlaceIt(true); }); F.appendChild(go);
    var bk=el('button','amb-pill amb-pill--quiet amb-pill--block',tw('sh.change')); bk.type='button'; bk.id='oAskBack'; bk.disabled=!!draft.busy; bk.setAttribute('data-k','askback');
    bk.addEventListener('click',toCheck); F.appendChild(bk);
    if(draft.snote) F.appendChild(statusLine(draft.snote));
  }
  /* V4b: PLACE SENDS ONE ORDER A LINE, in order, each under its own request id and the sheet's; a line placed stays placed,
     so a Place tapped again after a refusal sends only the lines still to go, and a retry of a line that landed is answered
     with its order. The line they typed rides with the first. */
  async function oPlaceIt(ask){
    var c=draft.check; if(!c||draft.busy) return;
    if(ask!==true) ask=false;
    var fig=ask&&String(c.propose||'').trim()!==''?+c.propose:null;
    if(ask&&fig!=null&&!(fig>0)){ draft.snote=tw('e.askFigure'); sheetDraw(); return; }
    if(!ask&&c.lines.some(function(l){ return l.over; })) return;
    draft.busy=true; draft.snote=''; sheetDraw();
    var mine=ticket, week=(prices&&prices.week&&prices.week.monday)||'';
    /* the exact spot sealed once, here, before anything leaves; a retry sends the same sealed copy */
    /* a practice account's spot is never kept (the Worker drops it), so it is not sealed and never stops Place; and a
       key the visit's one ask did not bring is asked for once more here, so one failed read no longer stops every delivery with a
       floor or unit. Nothing of the spot leaves unsealed. */
    if(c.pin&&!c.pinSealed&&TESTS.indexOf(user)<0){
      if(!SLIPKEY) await slipKeyNow();
      if(mine!==ticket) return;
      try{ c.pinSealed=SLIPKEY?await pinSeal(c.pin):null; }catch(e){ c.pinSealed=null; }
      if(mine!==ticket) return;
      if(!c.pinSealed){ draft.busy=false; draft.snote=sentence(tw(SLIPKEY?'e.pinBad':'e.keyMissing')); sheetDraw(); return; }   /* no key is not their location's fault */
    }
    var todo=c.lines.filter(function(l){ return !l.placed; });
    for(var i=0;i<todo.length;i++){
      var l=todo[i], body={product:l.product,qty:l.q,mode:c.mode,unit:l.rate,total:l.total,place:c.place,
        forFriend:!!(assoc&&c.forFriend),note:l===c.lines[0]?c.say:'',rid:l.rid,week:week,digest:c.digest};
      if(c.sheet) body.sheet=c.sheet;
      if(c.againOf&&l.product===c.againProd) body.againOf=c.againOf;
      if(c.wantBy) body.wantBy=c.wantBy;
      if(c.slot) body.slot=c.slot;
      if(c.pinSealed) body.pin=c.pinSealed;
      /* Negotiate: its own request id, so an ask is never answered with a placing of the same line, or the other way */
      if(ask){ body.ask=true; if(!l.askRid) l.askRid=mintRid(); body.rid=l.askRid; if(fig!=null) body.propose=+fig.toFixed(2); }
      if(c.amend){ delete body.note; delete body.sheet; delete body.total; delete body.unit; }
      if(act) delete body.note;   /* his Place carries no note */
      if(act&&draft.now&&c.mode==='collect'&&!c.amend&&!c.pool) body.now=true;   /* plan version 3: handed over and paid now */
      if(act&&body.now&&c.on) body.on=c.on;   /* plan version 4: the day of the sale, with it alone */
      if(act&&c.buyer&&body.forFriend) body.buyer=c.buyer;   /* plan version 4: their customer */
      /* a group order is joined, not placed: its size is the pool's, it is collected, and the Worker makes the one order */
      if(c.pool) body={q:l.q,total:l.total,unit:l.rate,digest:c.digest,rid:l.rid,forFriend:!!(assoc&&c.forFriend)};
      var r=act&&!c.pool&&!c.amend?await actPlace(user,body):await api(c.pool?'/pools/'+encodeURIComponent(c.pool)+'/join':c.amend?'/orders/'+encodeURIComponent(c.amend)+'/amend':'/orders',body);
      if(mine!==ticket) return;
      if(r.status===409&&(r.body.code==='pricesMoved'||r.body.error==='prices moved')){ draft.busy=false; await pricesMoved(r.body.prices); if(mine!==ticket) return; sheetDraw(); return; }
      /* a retry the Worker already has on this sheet is placed */
      if(!r.body.ok&&r.body.code==='sheetTwice'){ l.placed='placed'; continue; }
      if(!r.body.ok){
        draft.busy=false;
        draft.snote=wErr(r.body,'sh.notPlaced');
        /* a book turned off while this sheet was open leaves the page now, not at the next poll, and its line reads as no longer on their list */
        if(!act&&r.body.code==='bookOff'){ var gone=l.product||(pools.filter(function(p){ return p.id===c.pool; })[0]||{}).product;
          if(gone&&offBooks.indexOf(gone)<0) offBooks=offBooks.concat([gone]);
          booksCut(prices); booksCut(card); bsDrop(gone); l.gone=true; l.was=null; drawPrices();
          if(c.pool){ pools=pools.filter(function(p){ return p.id!==c.pool; }); drawHome(); } }
        /* a pool that closed, or one they are in already, is read again so Home says so */
        if(c.pool&&r.status===409){ await ordersAgain(); if(mine!==ticket) return; drawHome(); }
        /* S4 4.6: a refusal that the open orders explain (placed from another phone meanwhile) turns to the limit itself */
        if(r.status===400){ await ordersAgain(); if(mine!==ticket) return; drawOrder();
          if(!c.amend&&openN()>=OMAX&&!c.lines.some(function(x){ return x.placed; })){ draft.step='limit'; draft.check=null; draft.snote=''; } }
        sheetDraw(); return;
      }
      l.placed=(r.body.order&&r.body.order.id)||'placed';
      if(act) l.agreed=r.body.agreed||null;   /* plan version 2: his Place answers whether it was agreed, or why it waits */
    }
    draft.busy=false;
    /* COUNTER BATCH B: A SIZE PLACED IS FORGOTTEN, by what is picked on every road and by the basket when the
       sheet came from it, before the check that names them is let go, so nothing placed is offered or placed again */
    c.lines.forEach(function(l){ if(l.placed){ if(draft.pick) delete draft.pick[l.product]; if(draft.src==='basket') bsDrop(l.product); } });
    bsPatch();
    /* S4 4.5: Sent answers in the sheet; the Order tab behind it is drawn again with the order in it */
    draft.againOf=''; draft.againProd='';
    /* plan version 2: on Order as them, Sent says the lines were agreed, or the first reason one waits */
    var waits=act?c.lines.filter(function(l){ return l.agreed&&l.agreed.accepted===false; })[0]:null;
    var unhanded=act?c.lines.filter(function(l){ return l.agreed&&l.agreed.accepted&&l.agreed.handed===false; })[0]:null;
    draft.actSaid=!act?'':waits?tw('sh.actWaits',{w:waits.agreed.why||''}):unhanded?tw(unhanded.agreed.paid?'sh.actPaidNotHanded':'sh.actNotHanded',{w:unhanded.agreed.why||''})
      :c.lines.every(function(l){ return l.agreed&&l.agreed.accepted; })?tw(c.lines.every(function(l){ return l.agreed.handed===true; })?'sh.actDone'
      :c.lines.some(function(l){ return l.agreed.prepay; })?'sh.actAgreedPrepay':'sh.actAgreed'):'';
    draft.now=false; draft.on=''; draft.buyer='';   /* plan version 3: each sheet asks again */
    draft.asked=!!ask; draft.sent=c.lines[0].placed==='placed'?'':c.lines[0].placed; draft.sheetKeep=''; draft.step='sent'; draft.check=null; draft.say=''; draft.noteOpen=false; draft.pushNote=''; draft.forFriend=null; draft.when=''; draft.wantBy='';
    draft.mode=null; draft.place=null; draft.spot=null;   /* the next order asks its way afresh */
    sheetDraw();
    await ordersAgain(); if(mine!==ticket) return;
    drawOrder();
    if(c.pool) drawHome();
  }
  /* S4 4.5: SENT. See the order closes the sheet on the order itself. Step 1b: its notifications question retired, the
     bell asking instead */
  function drawSent(){
    sheetHead(null);
    var B=osh.body, top=el('div','osent');
    top.appendChild(ambIcon('check','otick'));
    var h=el('h2','amb-sheet__title',tw('sh.sent')); h.id='oshT'; top.appendChild(h);
    top.appendChild(el('p','amb-muted',tw(act?'sh.actSentP':draft.asked?'sh.askedP':'sh.sentP')));
    if(act&&draft.actSaid) top.appendChild(pNote(draft.actSaid,'oActSaid'));
    B.appendChild(top);
    if(actMsg){ var mb=el('button','amb-pill amb-pill--block',tw('sh.msgBack')); mb.type='button'; mb.id='oMsgBack'; mb.setAttribute('data-k','msgback'); mb.addEventListener('click',sheetClose); B.appendChild(mb); return; }
    /* Step 1b: Sent's ask retired; the bell in the saved app's header asks, on every view, until notifications are on */
    var see=el('button','amb-pill amb-pill--block',tw('sh.see')); see.type='button'; see.id='oSee'; see.setAttribute('data-k','see');
    /* stage 5's own screen for it; an order the list has not brought back yet opens on the next draw that has it */
    see.addEventListener('click',function(){ var id=draft.sent; sheetClose(); if(act&&seeOrder){ seeOrder(id); return; } placeShow('order');
      if(id&&oFind(id)) oOpen(id); else { wantOrder=id||''; drawOrder(); } });
    B.appendChild(see);
  }
  /* what the tab above the orders is drawn off: the Pay page, or New order and the limit in its place. A re-read of the
     account (a return to the page, a lapse reopened, S3 3.5) that changes it, or an order opening or closing across the
     limit, draws the tab again; otherwise the orders are patched (S5 5.5). The order sheet is never drawn by either:
     it lives at the root of the body, and only the limit step, which holds nothing typed, follows the orders */
  var drawnSig='';
  function formSig(){ return JSON.stringify([hold,odLeft(),view,assoc,prices,openN()>=OMAX,stageNow()]); }
  function drawOrder(){
    var sc=window.scrollY;
    drawnSig=formSig();
    /* a redraw (a poll, another order's tap) rebuilt the thread box empty and took the caret away
       mid-sentence; the line is kept per order in draft.says, and the box that had the caret gets it back */
    var fo=document.activeElement, keep=fo&&fo.getAttribute&&pOrder.contains(fo)?fo.getAttribute('data-say'):null,
        sel=keep?[fo.selectionStart,fo.selectionEnd]:null;
    spl().textContent='';
    /* S7-R3 of the review: all of this is the head of the list's column (oPlace puts it there), so on a desk the open
       order beside it starts at the top of the place, its money, Pay and messages in view */
    var top=el('div','otop amb-stack'); top.id='oTop'; oTopEl=top; oNewEl=null;
    /* S7 7.1: the header names the place, Orders; over the line the page below it still says what it is */
    if(hold) top.appendChild(el('h2','amb-section',tw('ord.due')));
    if(view) top.appendChild(el('p','onote',tw(act?'ord.act':'ord.view')));
    if(hold){
      /* S6 6.7: what is past its term, each part with the day it fell due, and one Pay for it */
      var dueBox=el('div','ohold amb-stack'), od=odNow(), left=odLeft();
      dueBox.appendChild(ambTile(tw('pay.overdue'),rm(left),odNote(od)));
      dueBox.appendChild(el('p','onote',tw('pay.hold',{rm:rm(left)})));
      if(od.parts.length>1){
        var L=el('div','amb-settings'), ul=el('ul','amb-settings__list');
        od.parts.forEach(function(x){
          var li=el('li'), r=el('div','amb-setting'), nm=el('span','amb-setting__name');
          nm.appendChild(partSpan(x)); nm.appendChild(el('span','obill__sub',dueWords(x))); coverTo(nm,x);
          r.appendChild(nm); r.appendChild(el('span','amb-setting__value odue',rm(x.rm))); li.appendChild(r); ul.appendChild(li);
        });
        L.appendChild(ul); dueBox.appendChild(L);
      }
      /* S6 6.4: one Pay, opening the pay sheet, where there were thirteen links, each naming a place to pay */
      if(!view){
        var hp=el('button','amb-pill amb-pill--sm',tw('pay.payRm',{rm:rm(left)})); hp.type='button';
        hp.setAttribute('data-back','pay:od');
        hp.addEventListener('click',function(){ openPay({kind:'acct', fig:left, label:'pay.overdue', note:function(){ return odNote(od); }},hp,'pay:od'); });
        dueBox.appendChild(hp);
      }
      dueBox.appendChild(el('p','onote',tw('ord.holdP')));
      var sv=el('button','amb-pill amb-pill--sm amb-pill--quiet',tw('ord.seeStmt')); sv.type='button';
      sv.addEventListener('click',function(){ placeShow('stmt'); });
      dueBox.appendChild(sv);
      /* the note was drawn in the order form alone, which this page never shows */
      if(draft.note) dueBox.appendChild(statusLine(draft.note));
      top.appendChild(dueBox);
    } else if(ro()){
      /* no order form on his read-only view */
    } else if(!sold().length){
      top.appendChild(el('p','onote',noOrderLine()));
    } else {
      /* S4 4.3: the form is a sheet now, laid over the page from here */
      /* how ordering goes is said to who has not ordered yet; after that Orders opens on what is owed */
      if(!orders.length) top.appendChild(el('p','onote',tw('ord.lead')));
      var full=openN()>=OMAX;
      if(full){ var lim=el('div','amb-notice amb-notice--warn'); lim.id='oLimit'; lim.appendChild(ambIcon('info')); lim.appendChild(el('span',null,limitLine())); top.appendChild(lim); }
      else {
        if(hoursError||counterHours&&!counterHours.open){
          top.appendChild(el('p','onote',tw(hoursError?'hours.unavailable':'hours.closed')));
        }
        var nb=el('button','amb-pill amb-pill--sm',tw('sh.new')); nb.type='button'; nb.id='oNew'; oNewEl=nb;   /* held here: each draw of the place moves it from the head into the lede */
        nb.addEventListener('click',function(){ goOrder(); });
        nb.insertBefore(ambIcon('plus','amb-icon--sm'),nb.firstChild);
        top.appendChild(nb);
      }
      if(osh&&draft.step==='limit') sheetDraw();
    }
    /* Step 1b: notifications are the bell's, in the header of every view of the saved app; this pane retired */
    oPlace();
    if(keep){ var kbox=[].filter.call(pOrder.querySelectorAll('input[data-say]'),function(x){ return x.getAttribute('data-say')===keep; })[0];
      if(kbox){ try{ kbox.focus({preventScroll:true}); kbox.setSelectionRange(sel[0],sel[1]); }catch(e){} } }
    window.scrollTo(0,sc);
    drawHome();
    openWanted();
    thWanted();
    againWanted();
  }

  /* S5 5.3: WHERE AN ORDER IS, IN THE CUSTOMER'S WORDS. The record's states are the
     desk's; they read Placed, Confirmed, Ready to collect or to deliver, Collected or Delivered once the goods are all
     with them, Complete, Declined, and Cancelled by you or by us, read off who cancelled it. Never Acknowledged,
     Withdrawn or handed over. The tone follows the word: steel and dashed while it waits on us, brass ready,
     verdigris confirmed or moved, mist closed. */
  function oWord(st,o,by){
    var d=o.mode==='deliver';
    var k={placed:'st.placed', acknowledged:'st.acknowledged', ready:d?'st.readyDeliver':'st.readyCollect', done:'st.done', declined:'st.declined',
      cancelled:by==='desk'?'st.cancelledUs':'st.cancelledYou'}[st];
    return k?tw(k):st;
  }
  /* S11 11.7: the event that ended an order, whose note is his reason for a decline or a cancellation of his */
  function endOf(o){ var h=(o.history||[]).filter(function(x){ return x&&x.status===o.status&&!/^point moved to /.test(String(x.note||'')); }); return h.length?h[h.length-1]:null; }
  function stateWord(o){
    if(oPayable(o)&&movedAll(o)) return tw(o.mode==='deliver'?'st.delivered':'st.collected');
    var e=endOf(o);
    return oWord(o.status,o,e?e.by:'');
  }
  /* THE MOVE TO AMBIENT: a state is the system's Chip, its dot and its word: plain while it waits on us or has ended, warn while it is
     ready and not yet with them, pos once it is agreed or with them. The glyph before the word went with the recipes;
     the word is unchanged, and so is what a reader hears. */
  function stateChip(o,cls){
    var s=o.status, tone=s==='ready'&&!movedAll(o)?' amb-chip--warn':(s==='acknowledged'||s==='done'||oPayable(o))?' amb-chip--pos':'';
    var c=el('span',(cls?cls+' ':'')+'amb-chip'+tone);
    var dot=el('span','amb-chip__dot'); c.appendChild(dot); c.appendChild(document.createTextNode(stateWord(o)));
    return c;
  }
  /* what happened, a step a line, in the same words: the record's notes are the desk's shorthand */
  function histLine(x,o){
    /* S13: a sentence a line, with the way paid ("by ...") a sentence of its own where there is one */
    var n=String(x.note||''), m, by=x.method?'By':'', how={m:function(L){ return methodWord(x.method,x.account,L); }};
    if((m=/^paid ([0-9.]+)$/.exec(n))) return tw('hist.paid'+by,Object.assign({rm:rm(+m[1])},how));
    /* S6 6.5 (D7): what they said they sent is a claim until his answer, which is a line of its own */
    if((m=/^sent ([0-9.]+)$/.exec(n))) return tw('hist.sent'+by,Object.assign({rm:rm(+m[1])},how));
    if((m=/^received ([0-9.]+)$/.exec(n))) return tw('hist.received',{rm:rm(+m[1])});
    if((m=/^not found ([0-9.]+)$/.exec(n))) return tw('hist.notFound',{rm:rm(+m[1])});
    if((m=/^payment of ([0-9.]+) recorded$/.exec(n))) return tw('hist.recorded',{rm:rm(+m[1])});
    /* plan 4: a step we recorded by mistake, taken back */
    if((m=/^payment of ([0-9.]+) taken back$/.exec(n))) return tw('hist.undonePay',{rm:rm(+m[1])});
    if((m=/^([0-9.]+) unit taken back$/.exec(n))) return tw('hist.undoneMove',{a:Uq(+m[1],oUnit(o))});
    /* S11 11.8 and 11.9: cash he took at the handover, and a short order closed at what was handed over */
    if((m=/^paid ([0-9.]+) in cash$/.exec(n))) return tw('hist.cash',{rm:rm(+m[1])});
    if((m=/^closed at ([0-9.]+) unit of the ([0-9.]+) ordered$/.exec(n))) return tw('hist.closed',{a:Uq(+m[1],oUnit(o)), b:m[2]});
    if((m=/^amended to ([0-9.]+) unit, ([0-9.]+) goods, ([0-9.]+) delivery$/.exec(n))) return tw('hist.amended',{a:Uq(+m[1],oUnit(o)), g:rm(+m[2]), d:rm(+m[3])});
    if((m=/^([0-9.]+) unit (delivered|collected)$/.exec(n))) return tw('hist.'+m[2],{a:Uq(+m[1],oUnit(o))});
    if((m=/^price (asked|offered|confirm|taken|passed|withdrawn)(, order cancelled)?$/.exec(n))) return tw('hist.price.'+m[1]+(m[2]?'Cx':''));
    /* Counter Batch A: his Change point, a line of its own, never a second Ready */
    if((m=/^point moved to ([A-Z][0-9]{1,2})$/.exec(n))) return tw('hist.pointMoved',{p:m[1]});
    if(x.method) return tw('hist.chose'+by,how);
    return n?tw('hist.withNote',{s:oWord(x.status,o,x.by), n:n}):oWord(x.status,o,x.by);
  }
  /* money and goods are two tracks, so what is still owed and what is still to come are read
     off the order, never off a single word of state. Both figures are the ones the desk holds. */
  function dueOf(o){ return +((o.total+(+o.delivery||0))-(+o.paid||0)-(+o.credit||0)).toFixed(2); }   /* less their credit, paid at our confirmation */
  /* an advance as the engine reads it: the share of the goods handed over above the share paid */
  function aheadOnGoods(o){ var owed=o.total+(+o.delivery||0), pf=owed>0?((+o.paid||0)+(+o.credit||0))/owed:0, mf=o.qty>0?(+o.moved||0)/o.qty:0; return mf>pf+1e-9&&dueOf(o)>0.004; }
  function heldUnpaid(){ return orders.some(function(o){ return ['cancelled','declined'].indexOf(o.status)<0&&aheadOnGoods(o); }); }
  /* THE ANSWER TO A TAP ON AN ORDER IS DRAWN BESIDE WHAT WAS TAPPED. Every answer went
     to the form's one note, which the pay screen over 100 never draws, so I have paid, Confirm,
     Withdraw and Send answered nothing there, and on the order page the answer sat above the form, a
     screen away. It lives in draft, so signing out and signing in forget it as they forget the rest.
     k names the control; where the answer took the control away (paid in full, withdrawn), the line
     goes under the order's state, which is where the change shows. */
  function statusLine(t){ var p=el('p','msg',t); p.setAttribute('role','status'); return p; }
  function tapSaid(o,k,t){ draft.tap=t?{id:o.id,k:k,t:t}:null; }
  /* ---- S5 5.1: THE ORDERS, AS ROWS. What needs them first (something to pay, a reply not yet
     read), then what is open, then the earlier orders under one fold that draws nothing until it is opened: a
     customer with sixty orders had sixty panes built on every poll. A row is one tap onto that order. ---- */
  function oFind(id){ return orders.filter(function(o){ return o.id===id; })[0]||null; }
  function oUnit(o){ var P=prices&&prices.products&&prices.products.filter(function(x){ return x.product===o.product; })[0]; return P?P.unit:'unit'; }
  function oClosed(o){ return ['done','declined','cancelled'].indexOf(o.status)>=0; }
  function oPayable(o){ return ['acknowledged','ready'].indexOf(o.status)>=0; }
  /* STAGE 6 PLUGS IN HERE: claimed is what they have said they sent above what he has confirmed, a field the
     order does not carry yet. Until it does it reads nothing, and what is still to pay is what is owed. */
  function oClaimed(o){ var c=+o.claimed; return c>0?c:0; }
  /* S6 6.5: his Not found, each one a payments[] entry that keeps its answer */
  /* S6 fix: only while it is the newest word on what they sent and something is still owed: sent again since, or paid in
     full, it would tell them to pay again for money that has arrived */
  function oLost(o){ var ps=(o.payments||[]).filter(function(x){ return x&&x.claim; });
    return dueOf(o)>0.004?ps.filter(function(x){ return x.claim==='notfound'&&!ps.some(function(y){ return String(y.at)>String(x.answered||x.at); }); }):[]; }
  /* S6 fix: less what they sent against the account that reaches this order's row (nowOf) */
  function oToPay(o){ return Math.max(0,+(dueOf(o)-oClaimed(o)-oAcct(o)).toFixed(2)); }
  function oOwes(o){ return oPayable(o)&&oToPay(o)>0.004; }
  function oDay(iso,L){ try{ return dmyOf(klBits(iso),L); }catch(e){ return ''; } }
  /* A REPLY WAITS until this device has shown it: the moment of his last line seen, per order, kept here, each device its
     own (the book's seen, chat step 2b, is what puts Seen under his line on his page, never this). The store's first moment stands for everything a closed
     order said before this device ever looked, or the first open after this shipped put every old thank-you
     under Needs you. Order ids only, never the username; where the browser keeps nothing, it lasts the visit. Log out
     takes it with the rest, so the next account on this phone starts its own; an account open for a visit over one
     the phone keeps (S3) leaves it, being the kept account's too.
     HIS READ-ONLY VIEW READS NOTHING AS NEW AND WRITES NOTHING HERE: what their phone has shown is not on his, and
     his route leaves nothing behind on his phone. */
  var SEEN='salt-stmt-seen', seenMem=null;
  function seenGet(){
    var s=null; try{ s=JSON.parse(localStorage.getItem(SEEN)||'null'); }catch(e){ s=null; }
    if(s&&typeof s.t==='string'&&s.o&&typeof s.o==='object') return s;
    if(!seenMem){ seenMem={t:new Date().toISOString(),o:{}}; if(!OWNER) seenPut(seenMem); }
    return seenMem;
  }
  function seenPut(s){ seenMem=s; try{ localStorage.setItem(SEEN,JSON.stringify(s)); }catch(e){ /* kept for this visit only */ } }
  function hisLast(o){ var m=(o.msgs||[]).filter(function(x){ return x.by==='desk'; }); return m.length?String(m[m.length-1].at||''):''; }
  function seenMark(o){ var s=seenGet(); return s.o[o.id]||(oClosed(o)?s.t:''); }
  function replyWaiting(o){ var l=hisLast(o); return !view&&!!l&&l>seenMark(o); }
  /* shown means drawn open on a tab that is showing, by a tap on its row or a banner; his read-only view marks
     nothing. An order a desk opened by itself is not shown in this sense: the order form stands above it, so its
     thread can be a screen below the fold, and a tap on its row marks it. */
  function seeIt(o){ if(view||!o||pOrder.hidden||draft.oAuto) return; var l=hisLast(o); if(!l) return;
    /* chat step 2b: and the book is told they have seen his lines on it (seenTell, in the messages below) */
    seenTell(o.id,'/orders/'+encodeURIComponent(o.id)+'/seen',{upto:'d:'+l},l,o.seen&&o.seen.customer,function(b){ if(b.order) oPut(b.order); });
    var s=seenGet(); if((s.o[o.id]||'')>=l) return; s.o[o.id]=l; seenPut(s); drawHome(); }
  function oNeeds(o){ return oOwes(o)||replyWaiting(o); }
  function oWhy(o){
    var b=[];
    if(oOwes(o)) b.push(tw('why.toPay',{rm:rm(oToPay(o))}));
    if(oClaimed(o)>0) b.push(tw('why.sent',{rm:rm(oClaimed(o))}));
    if(oPayable(o)&&oLost(o).length) b.push(tw('why.lost'));
    if(replyWaiting(o)) b.push(tw('why.reply'));
    /* one he placed on their page says so while it is placed, read off its first step */
    if(!b.length&&o.status==='placed') b.push(tw(o.history&&o.history[0]&&o.history[0].by==='desk'?'why.forYou':'why.placed'));
    var t=b.join(', '); return t&&t.charAt(0).toUpperCase()+t.slice(1);
  }
  /* THE MOVE TO AMBIENT: AN ORDER IS A ROW, the same one as Home's (hRow and hSub): the book's mark thumb, the size, its state as a word and
     why it is here, then the day and the figure; the whole row opens the order, and its name says all of it in one sentence. An order that can be
     ordered again is a row with a control of its own: the row opens it and Order again stands beside it, never inside it. */
  function oRow(o,shown){
    var why=oCardWhy(o), sub=hSub(o,why);
    /* a state and its words in one (Placed for you) is said once, not as Placed, placed for you */
    if(why&&why.indexOf(stateWord(o))===0){ sub=el('span'); sub.appendChild(el('span',null,why)); }
    var pc=orderPace(o);
    var b=hRow({attrs:{'data-row':o.id}, thumb:markThumb(o.product), title:bookTitle(o.product,o.qty,oUnit(o)), sub:sub, pace:pc,
      age:oDay(o.at), amount:rm(o.total+(+o.delivery||0))});
    b.setAttribute('aria-label',tw(why?'ord.cardAriaWhy':'ord.cardAria',{d:oDay(o.at), a:Bq(o.product,o.qty,oUnit(o)), s:stateWord(o), w:why})+(pc&&pc.words?', '+pc.words:''));
    b.addEventListener('click',function(){ oOpen(o.id); });
    var out=b;
    if(oAgainOk(o)){
      b.classList.remove('amb-row'); b.classList.add('amb-row__main');
      out=el('li','amb-row'); out.setAttribute('data-wrap',o.id); out.appendChild(b);
      var g=el('button','amb-pill amb-pill--sm amb-pill--quiet',tw('oa.again')); g.type='button'; g.setAttribute('data-again',o.id);
      g.setAttribute('aria-label',tw('oa.againAria',{d:oDay(o.at)}));
      g.addEventListener('click',function(){ againOpen(oAgainOf(o),g); });
      var tr=el('span','amb-row__trail'); tr.appendChild(g); out.appendChild(tr);
    }
    if(o.id===shown){ b.setAttribute('aria-current','true'); out.setAttribute('aria-current','true'); }
    return out;
  }
  function oBuckets(){ var n=[],p=[],e=[]; orders.forEach(function(o){ (oNeeds(o)?n:oClosed(o)?e:p).push(o); }); return {needs:n,open:p,past:e}; }
  /* COUNTER BATCH A: AN ORDER IS A CARD, the whole card one control. Its day and time with its state on top,
     then the mark and size, what it waits on (to pay in ember) or how it ended, and the figure; its name says all of it in one sentence. */
  function oCardWhy(o){
    var w=oWhy(o); if(w) return w;
    /* their credit pays as money does, as dueOf reads it; the cancelled line below still reads money alone */
    var owed=o.total+(+o.delivery||0), paid=+o.paid||0, pc=paid+(+o.credit||0);
    if(pc>0.004&&pc>=owed-0.004) return tw('why.paidFull');
    if(paid<=0.004&&(o.status==='declined'||o.status==='cancelled')) return tw('why.nothingPaid');
    return '';
  }
  /* the four ways to look at them, each counted, exactly one pressed: the head's first row, a sliding segment drawn once (oTabsPaint) */
  var OTABS=[['all','ord.tab.all'],['open','ord.tab.open'],['pay','ord.tab.pay'],['done','ord.tab.done']];
  function oOf(k){ return k==='open'?orders.filter(function(o){ return !oClosed(o); }):k==='pay'?orders.filter(oOwes):k==='done'?orders.filter(oClosed):orders.slice(); }
  /* the four views stand in the head as its first row, drawn once, shown on Orders alone and, on a
     phone, not over an open order; each list draw repaints their counts and the one pressed where they stand, so the focus and the slide stay put. A view
     with nothing in it is dimmed, All never; before the orders are read their counts are blank */
  function oTabsShow(){
    var row=document.querySelector('#cHead > .otabs'); if(!row) return;
    var h=tab!=='order'||(pOrder.classList.contains('o-open')&&!oWide()); if(row.hidden!==h) row.hidden=h;
  }
  function oTabsPaint(){
    var row=document.querySelector('#cHead > .otabs'); if(!row) return;
    var cur=draft.oTab||'all';
    [].forEach.call(row.querySelectorAll('[data-otab]'),function(b){
      var k=b.getAttribute('data-otab'), n=oOf(k).length, c=b.querySelector('.amb-segment__count'), v=String(n), p=k===cur?'true':'false', dim=k!=='all'&&!n;
      if(c&&c.textContent!==v) c.textContent=v;
      if(b.getAttribute('aria-pressed')!==p) b.setAttribute('aria-pressed',p);
      if((b.getAttribute('aria-disabled')==='true')!==dim){ if(dim) b.setAttribute('aria-disabled','true'); else b.removeAttribute('aria-disabled'); }
    });
    oTabsShow();
  }
  (function(){
    var row=document.querySelector('#cHead > .otabs'); if(!row) return;
    row.addEventListener('click',function(ev){
      var b=ev.target.closest('[data-otab]'); if(!b||b.getAttribute('aria-disabled')==='true') return;
      draft.oTab=b.getAttribute('data-otab'); oDraw();
    });
  })();
  /* an empty view: one sentence, its heading and what it says, and the one way on */
  function oEmpty(k){
    var box=el('div','oempty'); box.appendChild(el('p','amb-empty',tw('ord.empty.'+k+'.t')+'. '+tw('ord.empty.'+k+'.b')));
    var go=null;
    if(k==='none'){ var nb=oNewEl; if(nb){ go=el('button','amb-pill amb-pill--sm amb-pill--quiet',tw('ord.empty.none.go')); go.addEventListener('click',function(){ sheetOpen(null,null,go); }); } }
    else{ var to=k==='done'?'open':'all'; go=el('button','amb-pill amb-pill--sm amb-pill--quiet',tw('ord.empty.'+k+'.go')); go.addEventListener('click',function(){ draft.oTab=to; oDraw(); }); }
    if(go){ go.type='button'; go.setAttribute('data-oempty',k); box.appendChild(go); }
    return box;
  }
  /* the orders as one list of rows: a row that carries its own control is already an li */
  function oUl(items,shown){
    var ul=el('ul','amb-list amb-list--card');
    items.forEach(function(o){ var n=oRow(o,shown), li=n.tagName==='LI'?n:el('li'); if(li!==n) li.appendChild(n); ul.appendChild(li); });
    return ul;
  }
  function oFold(box,past,shown){
    var eb=el('button','amb-more olater',tw(past.length===1?'ord.earlier1':'ord.earlierN',{n:past.length})); eb.type='button';
    eb.setAttribute('aria-expanded',draft.oEarlier?'true':'false');
    eb.addEventListener('click',function(){ draft.oEarlier=!draft.oEarlier; oDraw(); });
    box.appendChild(eb);
    if(draft.oEarlier) box.appendChild(oUl(past,shown));
  }
  /* ---- EARLIER BY MONTH (plan version 7, 7b, his "Orders lists every order") ------------------------------------------------------
     After their site orders, the live statement's lines that no site order holds, by month, behind one fold. A statement line is
     HELD by an order when the book (its index in the page's own mark table, data-b), the day (the row's, or the day the desk
     acknowledged it), the goods (the order's total, or the total before a close) and the delivery all agree; one order holds one
     line, one line one order, matched oldest order first. A cancelled or declined order holds nothing. Nothing is drawn without a
     live statement, and an issued statement is never read here. The page joins by what the line already says: no key leaves the Desk. */
  function earlierLines(){
    var lv=liveDoc(); if(!lv) return [];
    var tp=document.createElement('template'); tp.innerHTML=lv.body;
    var rows=[].slice.call(tp.content.querySelectorAll('table.amb-table[data-lines="orders"] > tbody > tr')), keys=BOOKIX, held={};
    function near(a,b){ return Math.abs(a-b)<0.005; }
    /* a cancelled order holds only its own cancelled line, never a live one (Fable's review); a declined one never had a row */
    orders.filter(function(o){ return o.status!=='declined'; })
      .sort(function(a,b){ return String(a.at||'').localeCompare(String(b.at||'')); })
      .forEach(function(o){
        var b=keys.indexOf(o.product||'salt'), days=[o.rowOn,ackDayOf(o)].filter(Boolean), goods=[+o.total||0], dv=+o.delivery||0;
        if(o.closed&&o.closed.total!=null) goods.push(+o.closed.total||0);
        for(var i=0;i<rows.length;i++){
          if(held[i]) continue;
          var r=rows[i], d=r.getAttribute('data-d'), g=parseFloat(r.getAttribute('data-g')), v=parseFloat(r.getAttribute('data-dv'))||0;
          if((o.status==='cancelled')!==r.classList.contains('is-off')) continue;
          if(+r.getAttribute('data-b')!==b||!d||days.indexOf(d)<0||isNaN(g)||!goods.some(function(x){ return near(x,g); })||!near(dv,v)) continue;
          held[i]=1; break;
        }
      });
    return rows.filter(function(r,i){ return !held[i]; });
  }
  /* one of the statement's lines, held by no order, as a row: the mark thumb of its book, the size, its state in words, its day and its figure. The
     statement's own cells are read for the words (its sealed document is not drawn here), the book from data-b. */
  function earlierRow(r){
    var txt=function(n){ return n?String(n.textContent||'').split(' ').filter(Boolean).join(' ').trim():''; }, keys=BOOKIX;
    /* the statement's lines are the system's Table now; a cell is read by its data-label, the size by .stm-size, the state by its chip */
    var cell=function(n){ return r.querySelector('td[data-label="'+n+'"]'); };
    var st=r.querySelector('.amb-chip'), subs=[].map.call(r.querySelectorAll('.amb-table__sub'),txt).filter(Boolean), cancelled=r.classList.contains('is-off');
    var li=hRow({tag:'li', thumb:markThumb(keys[+r.getAttribute('data-b')]||''), title:txt(r.querySelector('.stm-size'))||txt(cell('Quantity')),
      sub:[txt(st)].concat(subs).filter(Boolean).join(', '), age:txt(cell('Date')), amount:txt(r.querySelector('.stm-fig'))});
    if(cancelled) li.classList.add('is-off');
    ['data-m','data-d','data-g','data-dv','data-b'].forEach(function(k){ if(r.hasAttribute(k)) li.setAttribute(k,r.getAttribute(k)); });
    return li;
  }
  /* the system's Select: one of the months the lines hold, All first, the newest month first */
  function ambMonthSelect(months,pick,onPick){
    var lab=el('label','amb-field'), wrap=el('span','amb-select'), sel=document.createElement('select');
    lab.appendChild(el('span','amb-field__label',tw('acct.month')));
    sel.className='amb-input'; sel.setAttribute('data-mf-select','');
    [''].concat(months).forEach(function(m){ var o=document.createElement('option'); o.value=m; o.textContent=m?monthLabel(m):tw('acct.allPill'); sel.appendChild(o); });
    sel.value=pick||'';
    sel.addEventListener('change',function(){ onPick(sel.value||null); });
    wrap.appendChild(sel); wrap.appendChild(ambIcon('chevron','amb-icon--sm')); lab.appendChild(wrap);
    return lab;
  }
  function oEarlier(){
    var left=earlierLines(); if(!left.length) return null;
    var box=el('div','oearlier amb-stack'); box.setAttribute('data-earlier','');
    var eb=el('button','amb-more olater',tw(left.length===1?'ord.earlierBook1':'ord.earlierBookN',{n:left.length})); eb.type='button'; eb.setAttribute('data-earlier-fold','');
    eb.setAttribute('aria-expanded',draft.oEarlierBook?'true':'false');
    eb.addEventListener('click',function(){ draft.oEarlierBook=!draft.oEarlierBook; oDraw(); });
    box.appendChild(eb);
    if(!draft.oEarlierBook) return box;
    var by={}, months=[], groups=[];
    left.forEach(function(r){ var m=r.getAttribute('data-m')||''; if(!(m in by)){ by[m]=[]; if(m) months.push(m); } by[m].push(r); });
    months.sort().reverse(); if('' in by) months.push('');
    function apply(pick){ groups.forEach(function(g){ g.node.hidden=!!pick&&g.m!==''&&g.m!==pick; }); }
    var pick=months.indexOf(draft.oMonth)>=0?draft.oMonth:null, slot=el('div','mfil'); slot.hidden=true; box.appendChild(slot);
    months.forEach(function(m){
      var g=el('div','omonth amb-stack'), ul=el('ul','amb-list amb-list--ruled'); ul.setAttribute('aria-label',m?monthLabel(m):tw('ord.yours'));
      if(m) g.appendChild(el('h2','amb-section olab',monthLabel(m)));
      by[m].forEach(function(r){ ul.appendChild(earlierRow(r)); });
      g.appendChild(ul); box.appendChild(g); groups.push({m:m, node:g});
    });
    var real=months.filter(Boolean);
    if(real.length>=2){ slot.hidden=false; slot.appendChild(ambMonthSelect(real,pick,function(p){ draft.oMonth=p||''; apply(p); })); apply(pick); }
    return box;
  }
  /* a statement that could not be read or is withheld; an account with none yet (acct.later) is a new customer's, and says nothing here */
  function oHeld(){ var b=liveBad(); return b&&b!=='acct.later'?b:''; }
  function oList(shown){
    var box=el('div','olist amb-stack'); box.setAttribute('data-olist','');
    if(ordersFailed) box.appendChild(unreadNode('ord.unread',retryOrders));
    if(!orders.length){
      /* no site order yet: the statement's own lines, if it has any, are still their orders */
      var e0=ordersFailed?null:oEarlier();   /* with the orders unread every line would read as unheld, so none is drawn until they are (Fable's review) */
      /* a statement withheld is said, never read as a customer with no orders (the none state is a new customer's alone) */
      var lb0=oHeld();
      if(e0) box.appendChild(e0); else if(!ordersFailed) box.appendChild(lb0?unreadNode(lb0,lb0==='acct.unread'?retryAccount:null):oEmpty('none'));
      oTabsPaint();
      return box;
    }
    var B=oBuckets();
    oTabsPaint();
    var k=draft.oTab||'all';
    if(k==='all'){
      function sec(t,list){ box.appendChild(el('h2','amb-section amb-section--quiet olab',t)); box.appendChild(oUl(list,shown)); }
      if(B.needs.length) sec(tw('x.needs'),B.needs);
      if(B.open.length) sec(tw('ord.open'),B.open);
      if(B.past.length) oFold(box,B.past,shown);
      var ep=oEarlier(), lb1=oHeld(); if(ep) box.appendChild(ep); else if(lb1) box.appendChild(unreadNode(lb1,lb1==='acct.unread'?retryAccount:null));
      return box;
    }
    var list=oOf(k);
    if(!list.length) box.appendChild(oEmpty(k)); else box.appendChild(oUl(list,shown));
    return box;
  }
  /* THE SHELL IS TWO PANES FROM 960PX (the system's split of panes: the list of orders beside the open one, each scrolling on its own),
     the width the system turns on, where it was 860px. Below it the open order is the whole tab. An order stands beside the list once it is
     tapped, never by itself. */
  function oWide(){ try{ return !!(window.matchMedia&&window.matchMedia('(min-width: 960px)').matches); }catch(e){ return false; } }
  function oShownId(){
    if(draft.oOpen&&!oFind(draft.oOpen)) draft.oOpen='';
    /* nothing opens by itself any more, so a desk opens on the Open and Done columns and an order
       stands beside them once it is tapped */
    return draft.oOpen||'';
  }
  try{
    var oMq=window.matchMedia&&window.matchMedia('(min-width: 960px)');
    if(oMq&&oMq.addEventListener) oMq.addEventListener('change',function(){
      if(!oWide()&&draft.oAuto){ draft.oOpen=''; draft.oAuto=false; }
      oDraw();
    });
  }catch(e){ /* a browser that cannot say keeps the phone's one column */ }
  /* ---- S5 5.2: AN ORDER'S OWN SCREEN. The goods on their own track (Placed, Confirmed, Ready, then
     Collected or Delivered), so Paid can never run ahead of Delivered; the money on its own lines; ONE next action,
     the filled Pay while something is due and nothing filled when nothing is; the thread; what happened, folded;
     and Cancel at the foot while the goods have not moved. Built in named parts, each rebuilt on its own. ---- */
  function movedAll(o){ var m=+o.moved||0; return m>0&&m>=(+o.qty||0)-0.0004; }
  /* COUNTER BATCH B: ORDER AGAIN, ONE RULE for the order's screen, its row and Home's tiles: an order handed
     over in full whose size is still on their list, never a withdrawn, declined or group order, and nothing where nothing is ordered
     from here (his read-only view, the overdue gate) */
  function oAgainOk(o){
    return !!o&&!ro()&&!hold&&!hidePrices&&movedAll(o)&&o.status!=='cancelled'&&o.status!=='declined'&&!o.pool&&oSoldHas(o.product,o.qty,!!(assoc&&o.forFriend));
  }
  function oAgainOf(o){ return {product:o.product, q:o.qty, mode:o.mode==='deliver'?'deliver':'collect', place:o.mode==='deliver'?String(o.place||''):'', forFriend:!!o.forFriend, id:o.id}; }
  /* on the order's screen: one small pill, and today's figure off the list, never what it came to then */
  function oAgain(o){
    var w=el('div','oagain'); if(!oAgainOk(o)) return w;
    var P=soldFor(!!(assoc&&o.forFriend)).filter(function(x){ return x.product===o.product; })[0], a=oAgainOf(o);
    var b=el('button','amb-pill amb-pill--sm',tw('oa.again')); b.type='button'; b.setAttribute('data-again',o.id);
    b.addEventListener('click',function(){ againOpen(a,b); });
    w.appendChild(b);
    w.appendChild(el('p','onote',tw(a.mode==='deliver'?'oa.againD':'oa.againC',{rm:rm(priceAt(P,o.qty))})));
    return w;
  }
  /* Ready is counted from the newest Ready after the order went back to Agreed (its history line's mark), so a payment falls due from it */
  function firstAt(o,st){ var hs=o.history||[], from=0;
    if(st==='ready') for(var i=hs.length-1;i>=0;i--){ if(hs[i]&&hs[i].back===true){ from=i+1; break; } }
    var h=hs.slice(from).filter(function(x){ return x.status===st; })[0]; return h?h.at:''; }
  function ymdDay(s,L){ var m=/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(String(s||'')); return m?dmyOf({day:m[3],month:m[2],year:m[1]},L):''; }
  /* what the last tap on this order said, beside the control it came from; where the answer took the control away
     (paid in full, cancelled), under the order's state, which is where the change shows */
  function oTap(o){
    var tap=(draft.tap&&draft.tap.id===o.id)?draft.tap:null, k=tap&&tap.k;
    if(k==='pay'&&!oOwes(o) || k==='withdraw'&&!((oPayable(o)||o.status==='placed')&&!(+o.moved>0))) k='state';
    return {k:k, t:tap?tap.t:''};
  }
  /* COUNTER BATCH A: AN ORDER'S SHORT REFERENCE, seven symbols of the site's 30 (no 0, 1, I, L, O or U), four
     then three, derived from its id and never the id: the same on the card he works the order from, so a reference they quote finds it, and never a
     roster code's shape (that is two letters and a digit, then two or three letters) */
  var REF_ALPHA='23456789ABCDEFGHJKMNPQRSTVWXYZ';
  function refHash(s){ var h=2166136261; for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
  function orderRef(id){
    var a=refHash(String(id||'')), b=refHash(String(id||'')+'#'), out='';
    for(var i=0;i<4;i++){ out+=REF_ALPHA.charAt(a%30); a=Math.floor(a/30); }
    out+='-';
    for(var j=0;j<3;j++){ out+=REF_ALPHA.charAt(b%30); b=Math.floor(b/30); }
    return out;
  }
  /* THE PIN to a collection point: their maps app at the point's place, named by its code alone. Apple Maps on an iPhone, iPad or Mac, the
     geo: link Android hands to its maps app, Google Maps anywhere else; a plain navigation, so nothing is loaded from elsewhere */
  function pointHref(code,lat,lng){
    var ua=(navigator&&navigator.userAgent)||'', q=code?'Point%20'+code:'Location', ll=lat+','+lng;
    if(/iPhone|iPad|iPod|Macintosh/.test(ua)) return 'https://maps.apple.com/?ll='+ll+'&q='+q;
    if(/Android/.test(ua)) return 'geo:'+ll+'?q='+ll+'('+q+')';
    return 'https://www.google.com/maps/search/?api=1&query='+ll;
  }
  /* the way to the point in their maps app: a small quiet pill that says Directions (no map pin in the system's glyphs), the longer words read aloud */
  function pinLink(o){
    var a=el('a','amb-pill amb-pill--sm amb-pill--quiet opin',tw('pt.dir')); a.href=pointHref(o.point,o.pointAt.lat,o.pointAt.lng);
    if(/^https:/.test(a.getAttribute('href'))){ a.target='_blank'; a.rel='noopener'; }
    a.setAttribute('aria-label',tw('pt.pin',{c:o.point}));
    return a;
  }
  /* ---- Page 2, "The open order, both sides":
     ONE ORDER CARD, TWO READERS. The band, the Steps, the Bill and the thread with its composer are drawn here, once, for his page and the
     customer's; each side passes its own words (the customer's from the table, his plain ones) and owner says whose card it is. His page adds
     the figures, his decision, the rows that go on and Decline (stmt/owner.js); the customer's keeps the mark, what they owe in ember and the
     one Pay at the foot of the order. THE MOVE TO AMBIENT: every part is the system's own (Chip, Steps, Settings, Thread, Compose);
     the band is a chip, a line and a foot on Ambient's plain classes, laid out in design/site.css. ---- */
  /* the band: the state as a chip and the reference the customer sees, one line of when and how, then a foot of what it is */
  function oBandOf(o,b){
    var h=el('section','oband'), top=el('p','oband__head');
    if(b.aria) h.setAttribute('aria-label',b.aria);
    top.appendChild(b.chip);
    var ref=el('span','amb-chip oref',orderRef(o.id)); ref.setAttribute('data-ref',''); top.appendChild(ref);
    h.appendChild(top);
    var when=el('p','oband__when amb-muted'); (b.when||[]).forEach(function(x){ when.appendChild(typeof x==='string'?document.createTextNode(x):x); }); h.appendChild(when);
    var foot=el('div','oband__foot'); (b.foot||[]).forEach(function(x){ if(x) foot.appendChild(x); }); h.appendChild(foot);
    return h;
  }
  /* the goods' Steps (the system's, numbered by itself), Paid before the last: names are the side's words, Placed to Delivered or Collected with
     Paid before the last. Each step says where it stands in a word, Done, Now or Next, and when it happened under its name */
  function oStepsOf(o,names,next){
    var d=o.mode==='deliver', keys=['placed','confirmed','ready',d?'delivered':'collected'];
    var cur=o.status==='done'?4:movedAll(o)?3:(o.status==='ready'||(+o.moved||0)>0)?2:o.status==='acknowledged'?1:0;
    var at=[o.at,firstAt(o,'acknowledged'),firstAt(o,'ready'),''];
    var ol=el('ol','amb-steps'); ol.setAttribute('aria-label',names.aria);
    function step(state,name,time,chip){
      var li=el('li','amb-step'+(state==='done'?' is-done':state==='now'?' is-now':'')); if(state==='now') li.setAttribute('aria-current','step');
      li.appendChild(el('span','amb-step__title',name)); if(time) li.appendChild(el('span','amb-step__text',time));
      if(state==='done') li.appendChild(el('span','amb-chip amb-chip--pos',names.done||'Done'));
      else if(state==='now') li.appendChild(el('span','amb-chip amb-chip--warn',names.now||'Now'));
      else if(chip) li.appendChild(el('span','amb-chip',chip));
      return li;
    }
    names.goods.forEach(function(n,i){
      ol.appendChild(step(i<cur?'done':i===cur?'now':'',n,i<=cur?(i===3?(o.movedOn?ymdDay(o.movedOn):''):stepWhen(at[i])):'',i===cur+1?next:''));
    });
    /* PAID, the fourth step, before the goods' last: done once nothing is owed, which may come before the goods go
       on an order paid first; part paid, how much of what, "40/70" */
    var due=(+o.total||0)+(+o.delivery||0), paid=(+o.paid||0)+(+o.credit||0), settled=['acknowledged','ready','done'].indexOf(o.status)>=0&&due>0&&paid>=due-0.004;
    var pays=(o.payments||[]).filter(function(x){ return x&&(!x.claim||x.claim==='received')&&x.at; });
    var pli=step(settled?'done':'',names.paid,settled?stepWhen(pays.length?pays[pays.length-1].at:''):paid>0.004&&due>0?stepRm(paid)+'/'+stepRm(due):'','');
    pli.setAttribute('data-step','paid'); ol.insertBefore(pli,ol.lastChild);
    return ol;
  }
  /* the Bill as the system's Settings, read only: a row a line, its name (and a second line where one is said), its figure at the right; the
     total's name heavier and what is still owed in ember. A row is {k, v, sub, due, total, cls, vcls, lead, at:[name, value]} */
  function oBillOf(head,rows,lead){
    var s=el('section','obill amb-settings'), L=el('ul','amb-settings__list ordmoney');
    s.appendChild(el('h3','amb-settings__head obill__head',head));
    (lead||[]).forEach(function(n){ L.appendChild(n); });   /* the order's two labelled meters stand at the head of the Bill, ahead of its rows */
    rows.forEach(function(r){
      var li=el('li'), row=el('div','amb-setting obillrow'+(r.total?' obill__total':'')+(r.cls?' '+r.cls:'')), name=el('span','amb-setting__name');
      if(r.lead) name.appendChild(r.lead);
      name.appendChild(el('span','obill__k',r.k));
      if(r.sub){ var sb=el('span','obill__sub'+(r.subCls?' '+r.subCls:'')); sb.appendChild(typeof r.sub==='string'?document.createTextNode(r.sub):r.sub); name.appendChild(sb); }
      row.appendChild(name);
      row.appendChild(el('span','amb-setting__value'+(r.due?' obill__due':'')+(r.vcls?' '+r.vcls:''),r.v));
      if(r.at) row.setAttribute(r.at[0],r.at[1]);
      li.appendChild(row); L.appendChild(li);
    });
    s.appendChild(L);
    return s;
  }
  /* the thread: its head and its lines, the reader's own on the right; each side draws its lines (bubble) */
  function oThreadOf(head,lines,aria,conv){
    var w=el('section','omsgs amb-stack'), th=el('ol','amb-thread');
    th.setAttribute('role','log'); th.setAttribute('aria-label',aria);
    lines.forEach(function(b){ th.appendChild(b); });
    w.appendChild(el('h2','amb-section omsgs__head',head)); w.appendChild(th);
    /* chat step 5: the conversation's typing line, straight after its lines (Ambient 0.7.65) */
    if(conv) w.appendChild(typingLine(conv));
    return w;
  }
  /* the composer: a box and a round Send, each side saying what its box is for */
  function oComposerOf(ph,send){
    var f=el('form','amb-compose'), si=el('input','amb-input'), sg=el('button','amb-circle amb-circle--lg');
    si.type='text'; LINKS.hold(si,200); si.autocomplete='off'; si.setAttribute('enterkeyhint','send'); si.placeholder=ph; si.setAttribute('aria-label',ph);
    sg.type='submit'; sg.setAttribute('aria-label',send); sg.appendChild(ambIcon('send')); sg.appendChild(el('span','amb-vh',send));
    f.appendChild(si); f.appendChild(sg); f.field=si; f.sendButton=sg;
    return f;
  }
  /* THE BAND, the order's head: its state as a chip and its reference, when and how in one line, then the mark, the size and the figure and,
     while it waits at one of his points, the point and its way there */
  function oHead(o){
    /* the mark's thumb says the size; the band's middle holds the point while one waits there */
    var waits=o.point&&o.status==='ready'&&o.mode==='collect'&&!movedAll(o), col=el('span','oband__what');
    if(waits) col.appendChild(el('span','oband__point',tw('pt.at',{c:o.point})));
    return oBandOf(o,{aria:tw('oh.order'), chip:stateChip(o), when:[tw('oh.'+(o.mode==='deliver'?(o.place?'deliverTo':'deliver'):'collect')+(o.forFriend?'F':''),{t:Dd(stamp,o.at), p:o.place||''})],
      foot:[mtile(o.product,o.qty,oUnit(o)), col, el('strong','amb-num oband__sum',rm(o.total+(+o.delivery||0))),
        waits&&o.pointAt&&isFinite(o.pointAt.lat)&&isFinite(o.pointAt.lng)?pinLink(o):null]});
  }
  /* GOODS ONLY: a declined or cancelled order has no track to show. The system's Steps number themselves and draw their own marks (the receipt, tick,
     box and van of Counter Batch A went with the recipes); each step says Done, Now or Next, and the moment it happened sits under its name */
  function stepRm(v){ var n=Math.round((+v||0)*100)/100; return n%1?n.toFixed(2):String(n); }
  function stepWhen(iso){
    if(!iso) return '';
    try{ var k=klBits(iso), n=klBits(new Date().toISOString()); return k.day===n.day&&k.month===n.month&&k.year===n.year?k.hour+':'+k.minute:dmyOf(k); }catch(e){ return ''; }
  }
  function oSteps(o){
    var w=el('div');
    if(o.status==='declined'||o.status==='cancelled') return w;
    w.appendChild(oStepsOf(o,{aria:tw('oh.steps'), goods:[tw('st.placed'),tw('st.acknowledged'),tw('st.ready'),tw(o.mode==='deliver'?'st.delivered':'st.collected')], paid:tw('st.paid'), done:tw('oh.stepDone'), now:tw('oh.stepNow')},tw('oh.next')));
    return w;
  }
  /* where it stands and when, in one sentence, off the record's own moments. S11 11.7: an order he ended says so
     with his reason; S11 11.9: one he closed at what was handed over says the size it was and the size it is. */
  /* a placed order waiting on his Accept says how long he usually takes, off /hours: open with
     ten or more measured, the figure and its count; closed, when it opens and no figure; anything else (under ten, the hours not read,
     an ask or an offer on it) today's line. The figure is site-wide, measured by the Counter (stmt/confirm.js), never this order's. */
  function confirmDur(m){
    var h=Math.floor(m/60), r=m%60, a=h===0?'':h===1?tw('ow.hour'):tw('ow.hours',{n:h});
    return a&&r?a+' '+tw('ow.mins',{n:r}):a||tw('ow.mins',{n:r});
  }
  function confirmLine(o,put,p){
    var H=!hoursError&&counterHours&&typeof counterHours.open==='boolean'?counterHours:null, c=H&&H.confirm;
    if(!H||o.price){ put('ow.placed'); return; }
    if(!H.open){ put('ow.shut');
      if(H.nextOpen){ p.appendChild(document.createTextNode(' ')); put('ow.opens',{t:esch(hhmm(H.nextOpen)), d:function(L){ return esch(oDay(H.nextOpen,L)); }}); }
      return; }
    if(c&&c.n>=10&&c.n<=30&&c.mins>=15){ put('ow.within',{d:esch(confirmDur(c.mins))}); p.appendChild(document.createTextNode(' ')); put('ow.measured',{n:c.n}); return; }
    put('ow.placed');
  }
  function oWhen(o){
    /* S13: each a whole sentence from the table, its day in bold, his reason a slot */
    var w=el('div'), p=el('p','onote'), d=o.mode==='deliver', mv=+o.moved||0, paid=+o.paid||0, s=o.status, e=endOf(o),
        /* Step 1b: his reason is a sentence, the banner's body too; one filed before, with no stop, is given one */
        why=e&&e.note?esch(/[.!?]$/.test(e.note.trim())?e.note.trim():e.note.trim()+'.'):'', back=tw(paid>0?'ow.refunded':'ow.nothingOwed',{rm:rm(paid)}),
        went=function(x){ return function(L){ return esch(x(L)||wordIn(L,'ow.dayWent')); }; }, sz=function(q){ return function(L){ return esch(unitsOf(q,oUnit(o),L)); }; };
    function put(k,sl){ p.appendChild(setW(el('span'),k,sl)); }
    if(s==='placed') confirmLine(o,put,p);
    else if(s==='done') put('ow.done');
    else if(s==='declined'){ put(why?'ow.declinedWhy':'ow.declined',{why:why}); p.appendChild(document.createTextNode(' '+back)); }
    else if(s==='cancelled'&&e&&e.by==='desk'){ put(why?'ow.cancelUsWhy':'ow.cancelUs',{why:why}); p.appendChild(document.createTextNode(' '+back)); }
    else if(s==='cancelled') put(paid>0?'ow.cancelledPaid':'ow.cancelled',{rm:rm(paid)});
    else if(movedAll(o)) put(d?'ow.deliveredOn':'ow.collectedOn',{d:went(function(L){ return ymdDay(o.movedOn,L); })});
    else if(mv>0) put(d?'ow.partDeliveredOn':'ow.partCollectedOn',{d:went(function(L){ return ymdDay(o.movedOn,L); })});   /* the date stays, the count goes: the Bill's two meters lead with it */
    else if(s==='ready') put(d?'ow.readyDeliver':'ow.readyCollect',{d:Dd(oDay,firstAt(o,'ready'))});
    else put('ow.confirmed',{d:Dd(oDay,firstAt(o,'acknowledged'))});
    /* his Accept reminds them to pay now, in words only; every term stands */
    if(s==='acknowledged'&&!(mv>0)&&(+o.total||0)+(+o.delivery||0)-paid-oClaimed(o)>0.004){ p.appendChild(document.createTextNode(' ')); var sn=(d||o.prepay)?startNeed(o,START):0, pb=payBy(o);
      if(!sn) put(o.prepay?'ow.payNow':'ow.payNowCredit');
      else if(pb!==null&&Date.now()<=pb) put('ow.startBy',{rm:rm(sn), t:esch(hhmm(new Date(pb).toISOString())), d:Dd(oDay,new Date(pb).toISOString())});
      else put('ow.start',{rm:rm(sn)});
    }
    /* an order that takes them over to their next reward says so while it is still to pay, goods out or not, with no figure */
    if(o.rwd==='cross'&&(s==='acknowledged'||s==='ready')&&(+o.total||0)+(+o.delivery||0)-paid-oClaimed(o)>0.004){ p.appendChild(document.createTextNode(' ')); put('ow.rwdCross'); }
    /* the day they asked for, while it is still to come to them */
    if(o.wantBy&&!(mv>0)&&OPEN_ST.indexOf(s)>=0){ p.appendChild(document.createTextNode(' ')); put('ow.wantBy',{d:function(L){ return esch(ymdDay(o.wantBy,L)); }}); }
    /* the time asked for, while the goods are still to go */
    if(o.slot&&o.slotSpan&&!(mv>0)&&OPEN_ST.indexOf(s)>=0){ p.appendChild(document.createTextNode(' '));
      put('ow.window',{a:esch(winPart(o.slotSpan,0)), b:esch(winPart(o.slotSpan,1)), d:function(L){ return esch(ymdDay(winDay(o.slot),L)); }}); }
    if(d&&o.slot&&!(mv>0)&&s==='acknowledged'&&slotKept(o,Date.now(),START)===false){ p.appendChild(document.createTextNode(' ')); put('ow.hourGone'); }
    if(o.pinned&&o.mode==='deliver'&&!(mv>0)&&OPEN_ST.indexOf(s)>=0){ p.appendChild(document.createTextNode(' ')); put('ow.pinned'); }
    if(o.closed&&o.closed.qty){ p.appendChild(document.createTextNode(' ')); put('ow.closed',{a:sz(o.qty), b:esch(o.closed.qty), rm:rm(o.total)}); }
    w.appendChild(p);
    var tp=oTap(o); if(tp.k==='state'&&tp.t) w.appendChild(statusLine(tp.t));
    return w;
  }
  /* when what is still to pay may be paid, in one set of words for the order's screen and, inline, Home's Coming up, which
     said "when it arrives" of an order they collect (S7-R2 of the stage 7 review) */
  /* S13: which of eight, the order's screen saying it as pw.<k> and Home's Coming up as hc.still<k> */
  function payWhenKey(o){
    var mv=+o.moved||0, ar=o.mode==='deliver'?'Arrives':'Collect';
    if(mv>0&&movedAll(o)) return 'WithYou';
    /* an order at Ready is due at once, cash on handover included (his C1) */
    if(o.status==='ready') return 'DueNow';
    if(mv>0) return 'Part';
    /* V3: an order over the cap is paid before it is handed over, never at the handover */
    if(o.prepay) return 'Prepay';
    /* a delivery is not begun until 60% is in, so it is never said to wait for the door before that */
    if(ar==='Arrives'&&startNeed(o,START)>0) return 'Start';
    /* S6 6.8: cash chosen for the handover is paid then, never now */
    return (o.method==='cod'?'Cash':'Now')+ar;
  }
  function payWhen(o){ return tw('pw.'+payWhenKey(o)); }
  /* THE MONEY ON ITS OWN LINES: the goods, the delivery, what is paid, what they have sent and is waiting, and what
     is still to pay, with when it may be paid */
  /* F13: a claim waiting with a slip says so, and once its SLIP_DAYS are over, that it is no longer kept */
  function oSlipWord(o){
    var s=(o.payments||[]).filter(function(x){ return x&&x.claim==='waiting'&&x.slip; });
    if(!s.length) return 'om.waiting';
    return s.some(function(x){ return Date.now()-Date.parse(x.at)<SLIP_DAYS*864e5; })?'om.waitingSlip':'om.waitingSlipGone';
  }
  function oMoney(o){
    var R=[], paid=+o.paid||0, claimed=oClaimed(o), d=o.mode==='deliver', where=o.place?tw('om.to',{p:o.place}):'';
    /* S11 11.9: a short order closed at what was handed over is billed for that, and its Goods line says so */
    /* a price we set on this order when we acknowledged it, with what they placed it at beside it; never of an order past the
     list, which they placed at no figure (else it reads "You placed it at 0.00") */
    R.push({k:tw('om.goods'), v:rm(o.total), sub:o.closed&&o.closed.qty?tw('om.handed',{a:Uq(o.qty,oUnit(o)), b:o.closed.qty})
      :typeof o.asked==='number'&&o.asked>0.004&&Math.abs(o.asked-(+o.total||0))>0.004?tw('om.placedAt',{rm:rm(o.asked)}):''});
    if(d) R.push(o.status==='placed'?{k:tw('sh.delivery'), v:'', sub:o.place?tw('om.setToP',{p:o.place}):tw('om.set')}:{k:tw('sh.delivery'), v:rm(o.delivery||0), sub:where});
    /* our newest change of what they buy, and what the order was before it */
    var cg=o.changed;
    if(cg&&cg.was&&cg.at){
      var cw=cg.was, wway=cw.mode==='deliver'?tw('om.wasDeliver',{rm:rm(+cw.delivery||0)}):tw('om.wasCollect');
      /* a take-back or an earlier window says what it was; the terms' line only where the terms moved */
      var more=typeof cg.wasPaid==='number'||typeof cg.wasMoved==='number'||cg.wasSlot!==undefined||cg.wasReady===true;
      var subs=[];
      if(!more) subs.push(tw('om.was',{u:Uq(cw.qty,oUnit(o)), rm:rm(cw.total), w:wway}));
      if(typeof cg.wasPaid==='number') subs.push(tw('om.wasPaid',{rm:rm(cg.wasPaid)}));
      if(typeof cg.wasMoved==='number') subs.push(tw('om.wasMoved',{u:Uq(cg.wasMoved,oUnit(o))}));
      if(cg.wasReady===true) subs.push(tw('om.wasReady'));
      if(cg.wasSlot!==undefined) subs.push(cg.wasSlot&&cg.wasSpan?tw('om.wasWin',{a:winPart(cg.wasSpan,0), b:winPart(cg.wasSpan,1), d:function(L){ return ymdDay(winDay(cg.wasSlot),L); }}):tw('om.wasWinNone'));
      R.push({k:tw(cg.kind==='discount'?'om.discounted':'om.changed',{d:Dd(oDay,cg.at)}), v:'', sub:subs.join(' ')});
    }
    /* the reward unit that comes with this order: its mark, one unit, no charge, and no amount */
    if(o.rwd==='given') R.push({k:tw('om.rwd'), v:tw('om.rwdFree'), lead:markLead(o.product,20), cls:'orwd'});
    /* their credit, taken off at our confirmation, paid already and never a payment of theirs */
    if(+o.credit>0.004) R.push({k:tw('om.credit'), v:rm(+o.credit)});
    /* Counter Batch A: each payment we have, with its way and its day, where they add up to what is paid; else one line */
    var conf=(o.payments||[]).filter(function(x){ return x&&(!x.claim||x.claim==='received')&&+x.amount>0; }),
        csum=conf.reduce(function(s,x){ return s+(+x.amount); },0);
    if(paid>0&&conf.length&&Math.abs(csum-paid)<0.005) conf.forEach(function(x){
      R.push({k:tw('om.paid'), v:rm(+x.amount), sub:x.method?tw('om.byOn',{m:function(L){ return methodWord(x.method,x.account,L); }, d:Dd(oDay,x.at)}):tw('om.on',{d:Dd(oDay,x.at)})});
    });
    else if(paid>0) R.push({k:tw('om.paid'), v:rm(paid)});
    if(claimed>0) R.push({k:tw('om.sentByYou'), v:rm(claimed), sub:tw(oSlipWord(o))});
    var ac=oPayable(o)?oAcct(o):0;
    if(ac>0.004) R.push({k:tw('om.sentAcct'), v:rm(ac), sub:tw(acctWaiting()>0.004?'om.waiting':'om.received')});
    /* S6 6.5: a payment he could not find, while the order is still to pay */
    if(oPayable(o)) oLost(o).forEach(function(x){ R.push({k:tw('om.notFound'), v:rm(x.amount), sub:tw('om.checkBank'), due:true, vcls:'odue'}); });
    /* what is still to pay closes the Bill, its name heavier and its figure in ember while anything is owed */
    if(oPayable(o)){
      var tp=oToPay(o);
      R.push(tp>0.004?{k:tw('pay.still'), v:rm(tp), sub:payWhen(o), due:true, vcls:'odue', total:true, cls:'obill--due'}
        :{k:tw('pay.still'), v:rm(0), sub:tw(claimed>0||ac>0.004&&acctWaiting()>0.004?'om.sentWaiting':'om.paidFull'), total:true});
    }
    /* while it is agreed and not yet both complete, the Bill opens on two labelled meters, what is collected or delivered and what is paid */
    var sd=+o.credit>0.004;   /* the meter is the whole less what is owed, credit counted, so the Bill's Paid line (money paid alone) can differ: with a credit the meter is Settled */
    var pm=oPayable(o)?paceOf(o,dueOf(o)):null, lead=pm&&!(pm.goods==='full'&&pm.money==='full')?paceMeterRows(o,pm,[tw(d?'st.delivered':'st.collected'),tw(sd?'pace.settled':'om.paid')],
      [tw('pace.of',{a:paceNum(pm.moved),b:unitsOf(pm.qty,oUnit(o))}),tw('pace.of',{a:rm(pm.paid),b:rm(pm.whole)})],   /* the goods figure keeps its unit, 2.5 of 5 units */
      [tw(d?'pace.delivered':'pace.collected',{m:paceNum(pm.moved),q:paceNum(pm.qty)}),tw(sd?'pace.settledOf':'pace.paid',{p:rm(pm.paid),t:rm(pm.whole)})]):null;
    var bill=oBillOf(tw('om.h'),R,lead), pt=oTap(o);
    if(pt.k==='pay'&&pt.t) bill.appendChild(statusLine(pt.t));
    return bill;
  }
  /* ONE NEXT ACTION. Pay is the foot of the open order (the system's Foot): the one pill the record has while something is owed, stuck at the foot of
     its pane, and nothing when nothing is. It opens the pay sheet for this order (S6 6.4). Its answer is said under the Bill, where the money is.
     On a desk the head of the list (the lead, New order or the limit, the Pay page) is drawn by drawOrder and carried by oPlace. */
  var oTopEl=null, oNewEl=null;
  function oAct(o){
    var a=el('div','amb-foot');
    if(!view&&oOwes(o)){
      var pb=el('button','amb-pill amb-pill--block',tw('pay.payRm',{rm:rm(oToPay(o))})); pb.type='button';
      pb.setAttribute('data-back','pay:'+o.id);
      pb.addEventListener('click',function(){ openPay(orderCtx(o.id),pb,'pay:'+o.id); });
      a.appendChild(pb);
    }
    return a;
  }
  /* a fold is the system's fold, details with a head (its title and the chevron) over its body; kept open across a poll
     (draft[key]). It stands in the record's stack, and holds words here. */
  function oFolded(o,key,label,note,body){
    var w=el('details','amb-disclose amb-disclose--fold ofold'), id=key+'-'+o.id, open=!!(draft[key]||{})[o.id];
    var sm=el('summary','amb-disclose__head'), h=el('h3','amb-disclose__title',label);
    if(note!=null) h.appendChild(el('span','amb-section__note',String(note)));
    sm.appendChild(h); sm.appendChild(ambIcon('chevron','amb-icon--sm amb-disclose__mark'));
    body.id=id; body.classList.add('amb-disclose__body'); w.open=open;
    w.addEventListener('toggle',function(){ (draft[key]=draft[key]||{})[o.id]=w.open; });
    w.appendChild(sm); w.appendChild(body);
    return w;
  }
  /* DETAILS, folded: when it was ordered, the way, the window or the point, and the reference; no note. Kept open across a poll */
  function oDetails(o){
    var box=el('div','odet');
    function detailRow(k,v){ var p=el('p','amb-disclose__text'); p.appendChild(el('span','odet__k',k)); p.appendChild(document.createTextNode(': ')); p.appendChild(el('span','odet__v',v)); box.appendChild(p); }
    detailRow(tw('od.at'),stamp(o.at));
    detailRow(tw('od.way'),tw(o.mode==='deliver'?'od.deliver':'od.collect'));
    if(o.slot&&o.slotSpan) detailRow(tw('od.window'),tw('od.windowAt',{d:function(L){ return ymdDay(winDay(o.slot),L); }, a:winPart(o.slotSpan,0), b:winPart(o.slotSpan,1)}));
    if(o.pinned&&o.mode==='deliver') detailRow(tw('od.sealed'),tw('od.sealedV'));
    if(o.point) detailRow(tw('od.point'),tw(movedAll(o)||o.status==='done'?'pt.atDone':'pt.code',{c:o.point}));
    detailRow(tw('od.ref'),orderRef(o.id));
    return oFolded(o,'oDet',tw('od.h'),null,box);
  }
  /* ---- THE MESSAGES, on the system's Bubble and thread. Their lines stand right with where
   each one is: Sending, Sent (stored, one tick), Seen (two ticks, once the owner's page has had it on screen; seen ticks
   go both ways), or, lost on the way, Not sent with
   Tap to try again, which carries the line's own id, so a line that did arrive is not recorded twice. The owner's stand left, marked New
   until this device has shown them. The composer is a form, so Return sends; the line typed is kept per order
   until it goes, and the box is emptied the moment it does, the line then living in its bubble. ---- */
  function oOut(id){ var q=(draft.oOut=draft.oOut||{}); return q[id]||(q[id]=[]); }
  /* A LINE STORED WHOSE ANSWER WAS LOST stood twice, Sent from the thread and Not sent from here. An out line also
     goes once the thread holds more of their lines in its words than it did when it was sent (n), so a line said
     twice on purpose is still two. The words are compared as the site keeps them, spaces run together. */
  function oWords(s){ return LINKS.clip(String(s||'').split(' ').filter(Boolean).join(' '),200); }
  function oSame(o,w){ return (o.msgs||[]).filter(function(m){ return m.by==='customer'&&oWords(m.text)===w; }).length; }
  function oLanded(o){ var q=oOut(o.id); for(var i=q.length-1;i>=0;i--) if(q[i].pic?picIn(o,q[i].pic.id):oSame(o,q[i].w)>q[i].n){ if(q[i].pic) picLanded(o.id,q[i]); q.splice(i,1); } return q; }
  /* chat step 3: a photo on its way has landed once a line of the conversation names its id */
  function picIn(doc,id){ return ((doc&&doc.msgs)||[]).some(function(m){ return m&&(m.pic===id||(Array.isArray(m.pics)&&m.pics.indexOf(id)>=0)); }); }   /* chat step 5: or an album naming it */
  /* one found landed on a read (its answer lost, Not sent on screen): its small copy is kept, and the words typed with it go back in the box;
     one still on its way leaves its words to its own send, which sends them once its answer comes */
  function picLanded(conv,x){
    picKeep(x.pic); if(x.state==='sending') return;
    var w=String(x.then||''); x.then=''; if(!w) return;
    if(conv==='thread'){ var ti=document.getElementById('thIn'); if(ti){ ti.value=ti.value?w+' '+ti.value:w; draft.thDraft=ti.value; } return; }
    var says=(draft.says=draft.says||{}); says[conv]=says[conv]?w+' '+says[conv]:w; var inp=oSayIn(conv); if(inp) inp.value=says[conv];
  }
  function oPut(v){ for(var i=0;i<orders.length;i++) if(orders[i].id===v.id){ orders[i]=v; return; } }
  /* ---- CHAT STEP 2a: A DAY OVER ITS LINES, A LINE THAT QUOTES THE LINE IT ANSWERS, AND A LINE WHOSE WORDS OPEN
     REPLY AND COPY (Ambient 0.7.60). A line is named as stmt/orders.js lineId names it, who said it and its moment. One line of
     the page is open at a time (ambient.js), kept in draft.lineOpen so a redraw opens it again and gives the focus back. A reply
     carries the line's id alone (re), and the book takes the quoted words from its own copy of the conversation. ---- */
  function lidOf(m){ return (m&&m.by==='desk'?'d':'c')+':'+String((m&&m.at)||''); }
  /* chat step 5: a landed line's id on the page, its conversation's and its own; and where a line's quote takes the reader, the
     line it answers where that is drawn in the same conversation, else nowhere (a deleted line, one trimmed away) */
  function lineDom(conv,lid){ return 'ln-'+conv+'-'+lid; }
  function quoteTo(msgs,i,conv){ var re=msgs[i]&&msgs[i].re, id=re&&typeof re.id==='string'?re.id:''; if(!id) return ''; for(var j=0;j<msgs.length;j++) if(lidOf(msgs[j])===id) return lineDom(conv,id); return ''; }
  /* ---- CHAT STEP 2b (seen ticks shown both ways): A LINE OF THEIRS IS SEEN once his page has
     had it on screen, read off the conversation's seen, the moment of their newest line he has seen (stmt/orders.js seenUpto); Sent until
     then. And the book is told THEY HAVE SEEN his lines where this device marks its own New (seeIt, thSeen: never on his read-only view),
     with the lines on screen and the page showing, once a conversation at a time, naming his newest line drawn (its id), so a line that lands
     after the draw is never marked; keyed by order or by account (thKey), so another account signed in here is told afresh; a failure says
     nothing and is tried at the next draw. ---- */
  function seenBy(doc,side,m){ return String((doc&&doc.seen&&doc.seen[side])||'')>=String((m&&m.at)||'')?'seen':'sent'; }
  var seenBusy=null, seenSent=null;
  function seenTell(key,path,body,upto,mine,done){
    seenBusy=seenBusy||{}; seenSent=seenSent||{};
    if(document.hidden||!upto||String(mine||'')>=upto||seenBusy[key]||String(seenSent[key]||'')>=upto) return;
    seenBusy[key]=1;
    api(path,body).then(function(r){ delete seenBusy[key]; if(r&&r.body&&r.body.ok){ seenSent[key]=upto; done(r.body); } },function(){ delete seenBusy[key]; });
  }
  function dayKey(iso){ try{ var p=klBits(iso); return p.year+'-'+('0'+p.month).slice(-2)+'-'+p.day; }catch(e){ return ''; } }
  /* the time alone under a line, its day standing over it */
  function clock(iso){ try{ var p=klBits(iso); return p.hour+':'+p.minute; }catch(e){ return ''; } }
  /* the Kuala Lumpur day a line falls on: Today, Yesterday, or the day (C17) */
  function dayLi(iso){
    var k=dayKey(iso), now=Date.now(), w=k===dayKey(new Date(now).toISOString())?tw('day.today'):k===dayKey(new Date(now-864e5).toISOString())?tw('day.yest'):dmyOf(klBits(iso));
    var li=el('li','amb-thread__day'), t=el('time',null,w); t.setAttribute('datetime',k); li.appendChild(t); return li;
  }
  /* the lines of one conversation in order, a day standing over the first line of each Kuala Lumpur day */
  function withDays(into,items){ var last=''; items.forEach(function(it){ var k=dayKey(it.at); if(k&&k!==last){ into.push(dayLi(it.at)); last=k; } into.push(it.li); }); return into; }
  /* the first eighty characters, as the book's quote keeps them (QUOTE_MAX), never half a pair, its links said short */
  function clip80(t){ return LINKS.clip(LINKS.plain(t),80); }
  function lineOpen(conv,lid){ var o=draft.lineOpen; return !!o&&o.conv===conv&&o.lid===lid; }
  document.addEventListener('amb:line',function(ev){
    var t=ev.target, lid=t&&t.getAttribute&&t.getAttribute('data-line'), conv=t&&t.getAttribute&&t.getAttribute('data-conv');
    if(!lid) return;
    if(ev.detail&&ev.detail.open) draft.lineOpen={conv:conv,lid:lid}; else if(lineOpen(conv,lid)) draft.lineOpen=null;
  });
  /* a redraw keeps the focus where it was: on a line's words, or on its Reply or Copy */
  function lineFocus(root){
    var a=document.activeElement; if(!a||!root||!root.contains(a)) return null;
    var b=a.closest&&a.closest('li.amb-msg'), w=b&&b.querySelector('[data-line]');
    return w?{lid:w.getAttribute('data-line'), act:a.getAttribute('data-line-act')||''}:null;
  }
  function lineRefocus(root,k){
    if(!k||!root) return;
    var w=[].filter.call(root.querySelectorAll('[data-line]'),function(n){ return n.getAttribute('data-line')===k.lid; })[0]; if(!w) return;
    var t=k.act?(w.closest('li.amb-msg')||w.parentNode).querySelector('[data-line-act="'+k.act+'"]'):w;   /* a voice note's bar stands inside its words */
    try{ (t||w).focus({preventScroll:true}); }catch(e){}
  }
  /* what a line does: the reactions to choose (chat step 2c), Reply, Copy, then, on a line of mine still in its fifteen minutes and
     never the note an order was placed with, Edit and Delete, Delete last; the words are the button that opens them. Chat step 5: a menu over the line (Ambient 0.7.68), its reactions a bar along its top and each act a row with
     its glyph, so nothing under the line moves */
  function menuRowOf(g,w,danger){
    var r=el('button','amb-menu__item'+(danger?' amb-menu__item--danger':'')); r.type='button'; r.appendChild(ambIcon(g)); r.appendChild(document.createTextNode(w)); return r;
  }
  function lineActs(b,t,ln){
    var lid=lidOf(ln.m), aid='lacts-'+ln.conv+'-'+ln.i, open=lineOpen(ln.conv,lid), a=el('div','amb-msg__acts amb-menu'), mine=String((ln.m.rx&&ln.m.rx[RX_ME])||''), fresh=lineFresh(ln);
    t.type='button'; t.setAttribute('aria-expanded',open?'true':'false'); t.setAttribute('aria-controls',aid); t.setAttribute('data-line',lid); t.setAttribute('data-conv',ln.conv);
    a.id=aid; a.hidden=!open;
    var row=el('span','amb-react'); row.setAttribute('role','group'); row.setAttribute('aria-label',tw('msg.react'));
    RXS.forEach(function(e,j){
      var o=el('button','amb-react__opt',e); o.type='button'; o.setAttribute('aria-pressed',mine===e?'true':'false'); o.setAttribute('aria-label',tw('rx.'+(j+1))); o.setAttribute('data-line-act','rx'+(j+1));
      o.addEventListener('click',function(){ lineReact(ln.conv,ln.m,mine===e?'':e); }); row.appendChild(o);
    });
    a.appendChild(row);
    /* chat step 5 (files both ways): Open, first of the rows, on a PDF this page can open (a PDF line never quotes, so never beside Go to quote) */
    var dv=docAct(ln); if(dv){ var ob=menuRowOf('doc',tw('msg.fileOpen')); ob.setAttribute('data-line-act','open'); ob.addEventListener('click',function(){ dv(ob); }); a.appendChild(ob); }
    /* chat step 5: Go to quote, first of the rows where the line's quote takes the reader to its line (ambient.js does the going) */
    if(ln.to){ var g=menuRowOf('up',tw('msg.goQuote')); g.setAttribute('data-amb-to',ln.to); g.setAttribute('data-line-act','goto'); a.appendChild(g); }
    /* chat step 3: a photo line is never edited, and has no words to copy */
    /* chat step 5: nor an album line */
    var isPic=!!(ln.m.pic||ln.m.pics);
    [['reply','msg.doReply',lineReply,'reply']].concat(isPic?[]:[['copy','msg.doCopy',lineCopy,'copy']]).concat(fresh&&!isPic?[['edit','msg.doEdit',lineEdit,'edit']]:[]).forEach(function(d){
      var p=menuRowOf(d[3],tw(d[1])); p.setAttribute('data-line-act',d[0]);
      p.addEventListener('click',function(){ d[2](ln.conv,ln.m); }); a.appendChild(p);
    });
    /* chat step 4: a photo of ours, opened here, is seen large (View); one that could not be opened is asked again */
    /* chat step 5: an album, theirs or ours, is seen large whole (View) once any of it is drawn, and ours asked again where some could not be opened */
    (ln.m.pics?picAlbumActs(ln):ln.m.pic&&ln.m.by==='desk'?[picHisAct(ln)]:[]).forEach(function(hv){
      if(!hv) return;
      var hb=menuRowOf('image',tw(hv[1])); hb.setAttribute('data-line-act',hv[0]); hb.addEventListener('click',function(){ hv[2](hb); }); a.appendChild(hb);
    });
    if(fresh){
      var d=menuRowOf('trash',tw(delArmed(ln.conv,lid)?'msg.delSure':'msg.doDelete'),true); d.setAttribute('data-line-act','del');
      d.addEventListener('click',function(){ lineDelete(ln.conv,ln.m); }); a.appendChild(d);
    }
    b.appendChild(a);
  }
  /* the box says which line a reply answers, or which line of mine it changes (chat step 2c), with a way to cancel it */
  function refFill(t,re){ t.textContent=''; t.appendChild(el('b',null,tw(re.edit?'msg.editing':re.by==='desk'?'msg.reUs':'msg.reYou'))); t.appendChild(document.createTextNode(' '+clip80(re.text))); }
  function refOf(re,cancel){
    var p=el('p','amb-compose__ref'), t=el('span','amb-compose__ref-text'), x=el('button','amb-circle');
    refFill(t,re); x.type='button'; x.setAttribute('aria-label',tw(re.edit?'msg.editCancel':'msg.reCancel')); x.appendChild(ambIcon('close')); x.addEventListener('click',cancel);
    p.appendChild(t); p.appendChild(x); return p;
  }
  function lineReply(conv,m){
    var re={id:lidOf(m), by:m.by==='desk'?'desk':'customer', text:clip80(m.text)};
    if(conv==='thread'?draft.thEdit:(draft.oEdit||{})[conv]) editCancel(conv);
    draft.lineOpen=null; picLetGo(conv);
    if(conv==='thread'){ draft.thRe=re; thRefDraw(); thLines(true); try{ thIn.focus(); }catch(e){} return; }
    (draft.oRe=draft.oRe||{})[conv]=re; oPart(conv,'thread'); oPart(conv,'say');
    var s=pOrder.querySelector('.oscreen[data-order="'+conv+'"]'), inp=s&&s.querySelector('input[data-say]'); if(inp) try{ inp.focus(); }catch(e){}
  }
  async function lineCopy(conv,m){
    var t; try{ await navigator.clipboard.writeText(String(m.text||'')); t=tw('msg.copied'); }catch(e){ t=tw('msg.copyFail'); }
    lineSaid(conv,t);
  }
  /* a word under the box of one conversation: the thread's, or the open order's */
  function lineSaid(conv,t){
    if(conv==='thread'){ thSay(t); return; }
    tapSaid({id:conv},'say',t);
    var s=pOrder.querySelector('.oscreen[data-order="'+conv+'"]'), st=s&&s.querySelector('[data-said]'); if(st){ st.textContent=t; st.hidden=!t; }
  }
  /* ---- CHAT STEP 2c (a 15 minute edit window, a deleted line vanishes): A LINE OF MINE CHANGED OR TAKEN
     AWAY within fifteen minutes of its moment (the book holds the window, stmt/orders.js EDIT_MS, and says lineLate past it), and A REACTION, one
     of the six the book takes (RX), on any line that has landed, either side's; a second tap on the one chosen takes it back. Each goes under its
     own request id and the page draws what the book answers; a refusal is said under the box. Edit puts the line's words in the box with the
     line it changes over them (what was in the box before comes back once it is done); Delete asks a second tap, its words turned to say it
     goes for both sides, for DEL_MS. ---- */
  var EDIT_MS=15*60*1000, DEL_MS=4000, RX_ME='customer';
  var RXS=[[0x1F44D],[0x2764,0xFE0F],[0x1F602],[0x1F62E],[0x1F622],[0x1F64F]].map(function(c){ return String.fromCodePoint.apply(String,c); });
  function lineFresh(ln){ return !!ln&&!!ln.m&&ln.m.by===RX_ME&&!ln.placed&&Date.now()-Date.parse(ln.m.at)<EDIT_MS; }
  function delArmed(conv,lid){ var a=draft.delArm; return !!a&&a.conv===conv&&a.lid===lid&&Date.now()<a.until; }
  function lineRedraw(conv){ if(conv==='thread') thLines(); else oPart(conv,'thread'); }
  /* who said it and when, with edited where a line was changed */
  function metaOf(m){ var at=Dd(clock,m.at); return tw(m.by==='desk'?'msg.reply':'msg.you',{t:m.edited?tw('msg.editedAt',{t:at}):at}); }
  async function lineMove(conv,kind,lid,extra){
    var mine=ticket, th=conv==='thread', body;
    if(th){ body={rid:mintRid()}; body[{edit:'edit',unsay:'del',react:'react'}[kind]]=lid; Object.assign(body,extra); thN++; }
    else body=Object.assign({line:lid,rid:mintRid()},extra);
    var r=await api(th?'/thread':'/orders/'+encodeURIComponent(conv)+'/'+kind,body);
    if(mine!==ticket) return null;
    if(r.body&&r.body.ok){
      if(th){ thPut(r.body.thread); thAfter(); return true; }
      if(r.body.order&&r.body.order.id===conv) oPut(r.body.order); else { await loadOrders(); if(mine!==ticket) return null; }
      oPart(conv,'thread'); return true;
    }
    lineSaid(conv,r.body&&r.body.lost?tw('x.checkConn'):wErr(r.body,'msg.notDone'));
    return (r.body&&r.body.code)||'x';
  }
  function lineReact(conv,m,e){ draft.lineOpen=null; lineSaid(conv,''); lineMove(conv,'react',lidOf(m),{emoji:e}); }
  function lineDelete(conv,m){
    var lid=lidOf(m);
    if(delArmed(conv,lid)){ draft.delArm=null; draft.lineOpen=null; lineSaid(conv,''); lineRedraw(conv); lineMove(conv,'unsay',lid,{}); return; }
    var arm={conv:conv,lid:lid,until:Date.now()+DEL_MS}; draft.delArm=arm; lineRedraw(conv);
    setTimeout(function(){ if(draft.delArm===arm){ draft.delArm=null; lineRedraw(conv); } },DEL_MS);
  }
  function oSayIn(conv){ var s=pOrder.querySelector('.oscreen[data-order="'+conv+'"]'); return s&&s.querySelector('input[data-say]'); }
  /* the box drawn again, the focus given back where it was in it */
  function oSayDraw(conv){ var was=oSayIn(conv), had=!!was&&document.activeElement===was; oPart(conv,'say'); var now=had&&oSayIn(conv); if(now) try{ now.focus(); }catch(e){} }
  function lineEdit(conv,m){
    var e={edit:true, id:lidOf(m), text:String(m.text||'')};
    draft.lineOpen=null; picLetGo(conv);
    if(conv==='thread'){ e.keep=draft.thEdit?draft.thEdit.keep:thIn.value; draft.thEdit=e; draft.thRe=null; thIn.value=e.text; draft.thDraft=e.text; thRefDraw(); thLines(true); try{ thIn.focus(); }catch(x){} return; }
    var says=(draft.says=draft.says||{}), was=(draft.oEdit||{})[conv];
    e.keep=was?was.keep:(says[conv]||''); (draft.oEdit=draft.oEdit||{})[conv]=e; if(draft.oRe) delete draft.oRe[conv]; says[conv]=e.text;
    oPart(conv,'thread'); oPart(conv,'say');
    var inp=oSayIn(conv); if(inp) try{ inp.focus(); }catch(x){}
  }
  /* an edit let go: the box takes back what it held before */
  function editCancel(conv){
    if(conv==='thread'){ var e=draft.thEdit; draft.thEdit=null; if(e){ thIn.value=e.keep||''; draft.thDraft=thIn.value; } thRefDraw(); return; }
    var o=(draft.oEdit||{})[conv]; if(!o) return;
    delete draft.oEdit[conv]; var says=(draft.says=draft.says||{}); if(o.keep) says[conv]=o.keep; else delete says[conv];
    oSayDraw(conv);
  }
  /* the edit sent: what the box held before comes back; refused, its words go back in the box, over the line again unless the line is
     gone, not theirs or past its fifteen minutes, when the words stand as a new line would, with what the box held before after them */
  async function editSend(conv,e,t){
    var c=await lineMove(conv,'edit',e.id,{text:t});
    if(c===null) return;
    var again=c!==true&&['lineGone','lineLate','lineNotYours'].indexOf(c)<0;
    if(conv==='thread'){
      if(c===true){ if(!thIn.value&&e.keep){ thIn.value=e.keep; draft.thDraft=e.keep; } return; }
      thIn.value=(thIn.value?t+' '+thIn.value:t)+(!again&&e.keep?' '+e.keep:''); draft.thDraft=thIn.value; if(again&&!draft.thEdit){ draft.thEdit=e; draft.thRe=null; } thRefDraw(); return;
    }
    var says=(draft.says=draft.says||{});
    if(c===true){ if(says[conv]||!e.keep) return; says[conv]=e.keep; }
    else { says[conv]=(says[conv]?t+' '+says[conv]:t)+(!again&&e.keep?' '+e.keep:''); if(again&&!(draft.oEdit||{})[conv]){ (draft.oEdit=draft.oEdit||{})[conv]=e; if(draft.oRe) delete draft.oRe[conv]; } }
    oSayDraw(conv);
  }
  /* a line of the thread, the system's Message: its quote first where it answers a line, its words, then who and when, then where it is (Sending,
     Sent with one tick, Seen with two, Not sent; Ambient 0.7.61). His line, new to this device, says so in a chip. A line that has landed (ln.m, in its conversation ln.conv)
     opens Reply and Copy, except on his read-only view; a line still on its way (ln.re) shows the quote it carries */
  function lineWords(t,text){ return LINKS.draw(t,text,tw('msg.place')); }
  function bubble(side,text,meta,state,isNew,ln){
    var b=el('li','amb-msg'+(side==='mine'?' amb-msg--mine':'')+(state==='failed'?' is-error':'')), opens=!!(ln&&ln.m&&ln.conv&&!view);
    /* a line holding a link is a paragraph, since a link cannot be tapped inside a button; what opens its acts is a button last in it (Ambient 0.7.81) */
    var vo=!!(ln&&ln.pic&&ln.pic.voice), url=!(ln&&ln.pic!==undefined)&&LINKS.has(text), t=el(opens&&!vo&&!url?'button':'p','amb-msg__text'), op=t, re=ln&&(ln.m?ln.m.re:ln.re);   /* chat step 5: a voice line's bar opens its acts, its words a paragraph */
    /* chat step 2c: a quote of a line since deleted says so, its words gone with it */
    if(re&&(re.text||re.gone)){ var q=el('span','amb-msg__quote'); q.appendChild(el('b','amb-msg__quote-who',tw(re.by==='desk'?'msg.qUs':'msg.qYou'))); q.appendChild(el('span','amb-msg__quote-text',re.gone?tw('msg.qGone'):re.text)); t.appendChild(q);
      /* chat step 5: a quote whose line is drawn above it takes the reader there (Ambient 0.7.65), with Go to quote first in its acts */
      if(opens&&ln.to) q.setAttribute('data-amb-to',ln.to); }
    if(opens) b.id=lineDom(ln.conv,lidOf(ln.m));
    /* chat step 3: a photo line's words are the picture, or Photo sent, and nothing else */
    if(vo) voiceWords(t,ln.pic,opens,ln.conv);
    else if(ln&&ln.pic!==undefined) picWords(t,ln.pic,ln.m?ln.m.at:ln.at); else lineWords(t,text);
    if(url&&opens){ op=el('button','amb-msg__open'); op.setAttribute('aria-label',tw('msg.acts')); op.appendChild(ambIcon('more')); t.appendChild(op); }
    b.appendChild(t);
    var m=el('p','amb-msg__meta'); m.appendChild(el('span',null,meta));
    if(isNew) m.appendChild(el('span','amb-chip',tw('msg.new')));
    /* his line sent to many says so in a chip, so it never reads as written to them alone */
    if(ln&&ln.m&&ln.m.ann===true) m.appendChild(el('span','amb-chip',tw('msg.ann')));
    if(state){
      var st=el('span','amb-msg__state'+(state==='seen'?' is-seen':''));
      if(state==='seen'||state==='sent') st.appendChild(ambIcon(state==='seen'?'checks':'check'));
      st.appendChild(document.createTextNode(tw({sending:'msg.sending',sent:'msg.sent',seen:'msg.seen',failed:'msg.failed'}[state])));
      m.appendChild(st);
    }
    b.appendChild(m);
    /* chat step 2c: the reactions on a line, under its meta, theirs then mine, each saying whose it is to a reader */
    var rx=ln&&ln.m&&ln.m.rx;
    if(rx){
      var rp=el('p','amb-msg__rx');
      [[RX_ME==='customer'?'desk':'customer','msg.rxUs'],[RX_ME,'msg.rxYou']].forEach(function(s){ var e=rx[s[0]]; if(RXS.indexOf(e)<0) return; var c=el('span','amb-chip',e); c.appendChild(el('span','amb-vh',tw(s[1]))); rp.appendChild(c); });
      if(rp.childNodes.length) b.appendChild(rp);
    }
    if(opens) lineActs(b,vo?t.querySelector('.amb-msg__voice-bar'):op,ln);
    return b;
  }
  function oThread(o){
    var msgs=o.msgs||[], out=oLanded(o), n=msgs.length+out.length, since=(draft.oSince||{})[o.id], lines=[];
    if(view&&!n) return el('div');
    var items=[];
    msgs.forEach(function(m,i){
      var his=m.by==='desk';
      items.push({at:m.at, li:bubble(his?'theirs':'mine',m.text||'',metaOf(m),his?'':seenBy(o,'desk',m),his&&!view&&typeof since==='string'&&String(m.at)>since,picLn({m:m, conv:o.id, i:i, placed:m.at===o.at, to:quoteTo(msgs,i,o.id)},m))});
    });
    out.forEach(function(x){
      var b=bubble('mine',x.t,tw('msg.you',{t:Dd(clock,x.at)}),x.state,false,x.pic?{pic:x.pic, at:x.at}:{re:x.re});
      if(x.state==='failed'){
        if(x.why){ var y=el('p','amb-msg__meta',x.why); y.setAttribute('role','status'); b.appendChild(y); }
        var r=el('button','amb-pill amb-pill--sm amb-pill--quiet',tw('msg.retry')); r.type='button';
        r.addEventListener('click',function(){ oSend(o.id,x); });
        b.querySelector('.amb-msg__meta').appendChild(r);
      }
      items.push({at:x.at, li:b});
    });
    return oThreadOf(tw('msg.h'),withDays(lines,items),tw('msg.aria'),view?'':o.id);
  }
  /* his read-only view writes nothing; he answers on the desk */
  function oSay(o){
    var w=el('div','osay');
    if(view) return w;
    var f=oComposerOf(tw('msg.ph'),tw('msg.send')), si=f.field, re=(draft.oRe||{})[o.id], ed=(draft.oEdit||{})[o.id];
    /* chat step 2c: the line of mine an edit changes stands over the box, as a reply's quote does */
    /* chat step 3: a photo ready stands in the reply line, and the circle that adds one before the field, while his key is filed and no edit is open */
    var pr=picReadyOf(o.id); slipKeyLoad();
    if(ed) f.insertBefore(refOf(ed,function(){ editCancel(o.id); var i=oSayIn(o.id); if(i) try{ i.focus(); }catch(e){} }),f.firstChild);
    else if(pr&&(pr.url||pr.file)) f.insertBefore(picRefOf(pr,function(){ picDrop(o.id); if(pr.voice&&voiceFocus(o.id,'button[data-voice-mic]')) return; var i=oSayIn(o.id); if(i) try{ i.focus(); }catch(e){} }),f.firstChild);
    else if(re) f.insertBefore(refOf(re,function(){ if(draft.oRe) delete draft.oRe[o.id]; oPart(o.id,'say'); var s=pOrder.querySelector('.oscreen[data-order="'+o.id+'"]'), i=s&&s.querySelector('input[data-say]'); if(i) try{ i.focus(); }catch(e){} }),f.firstChild);
    if(SLIPKEY&&!ed) picAdd(o.id,f);
    si.setAttribute('data-say',o.id); si.value=(draft.says||{})[o.id]||'';
    voiceAdd(o.id,si,f.sendButton);   /* chat step 5: the circle that records, in Send's place while the box holds nothing to send */
    si.addEventListener('input',function(){ (draft.says=draft.says||{})[o.id]=si.value; if(si.value.trim()) typingTell(o.id); });
    var tp=oTap(o), said=statusLine(tp.k==='say'?tp.t:''); said.setAttribute('data-said',''); said.hidden=!said.textContent;
    f.addEventListener('submit',function(ev){
      ev.preventDefault();
      var t=String(si.value||'').trim(), pr1=picReadyOf(o.id);
      if(pr1&&pr1.busy) return;
      if(!t&&!(pr1&&pr1.id)) return;
      if(oTap(o).k==='say') tapSaid(o,'say','');
      said.textContent=''; said.hidden=true;
      /* chat step 3: a photo ready goes first, a line of its own; the words go after it once it lands */
      if(pr1&&pr1.id){
        delete draft.picReady[o.id];
        var px={t:picT(pr1), w:'', n:0, at:new Date().toISOString(), state:'sending', rid:mintRid(), why:'', re:null, pic:pr1, then:t};
        oOut(o.id).push(px); si.value=''; if(draft.says) delete draft.says[o.id];
        var rlp=f.querySelector('.amb-compose__ref'); if(rlp) rlp.remove();
        oSend(o.id,px); oSayDraw(o.id); return;
      }
      var ed1=(draft.oEdit||{})[o.id];
      if(ed1){ delete draft.oEdit[o.id]; si.value=''; if(draft.says) delete draft.says[o.id]; var rl1=f.querySelector('.amb-compose__ref'); if(rl1) rl1.remove(); editSend(o.id,ed1,t); return; }
      var wd=oWords(t), q=oOut(o.id);
      var x={t:t, w:wd, n:oSame(oFind(o.id)||o,wd)+q.filter(function(y){ return y.w===wd; }).length, at:new Date().toISOString(), state:'sending', rid:mintRid(), why:'', re:(draft.oRe||{})[o.id]||null};
      q.push(x);
      si.value=''; if(draft.says) delete draft.says[o.id];
      if(draft.oRe) delete draft.oRe[o.id];
      var rl=f.querySelector('.amb-compose__ref'); if(rl) rl.remove();
      oSend(o.id,x); voiceSwap(o.id);
    });
    w.appendChild(f); w.appendChild(said);
    return w;
  }
  /* REFUSED, IT WILL BE REFUSED AGAIN (their twenty lines, a lapsed session): the words go back in the box, ahead of
     anything typed since, and the reason stands under it. Only a line the network lost is offered again. */
  function oRefused(id,x,why,code){
    var q=oOut(id), i=q.indexOf(x); if(i>=0) q.splice(i,1);
    /* chat step 3: a photo refused puts back the words typed with it, never the word Photo; the photo is chosen again if it can go */
    var back=x.pic?String(x.then||''):x.t; x.then='';
    var says=(draft.says=draft.says||{}); if(back) says[id]=says[id]?back+' '+says[id]:back;
    if(picBack(id,x,code)) oPart(id,'say');
    tapSaid({id:id},'say',why||tw('msg.notSent'));
    /* chat step 2a: its words go back with the line they answer, unless the book refused that line (it would be refused again) or
       another line was chosen meanwhile; the box is drawn again, so a focus in it is given back */
    var ore=(draft.oRe=draft.oRe||{});
    if(x.re&&code!=='reBad'&&!ore[id]&&!(draft.oEdit||{})[id]){
      ore[id]=x.re;
      var s0=pOrder.querySelector('.oscreen[data-order="'+id+'"]'), was=s0&&s0.querySelector('input[data-say]'), had=!!was&&document.activeElement===was;
      oPart(id,'say');
      var now=had&&pOrder.querySelector('.oscreen[data-order="'+id+'"] input[data-say]'); if(now) try{ now.focus(); }catch(e){}
    }
    var s=pOrder.querySelector('.oscreen[data-order="'+id+'"]'), inp=s&&s.querySelector('input[data-say]'), st=s&&s.querySelector('[data-said]');
    if(inp) inp.value=says[id]||'';
    if(st){ st.textContent=draft.tap.t; st.hidden=false; }
    oPart(id,'thread');
  }
  /* one part of the open screen drawn again, and nothing else on it */
  function oPart(id,k){
    var s=pOrder.querySelector('.oscreen[data-order="'+id+'"]'), o=oFind(id); if(!s||!o) return;
    var was=[].filter.call(s.children,function(c){ return c.getAttribute('data-part')===k; })[0]; if(!was) return;
    var kf=lineFocus(was), now=oPartOf(k,o);
    was.replaceWith(now); lineRefocus(now,kf);
  }
  async function oSend(id,x){
    var mine=ticket; x.state='sending'; x.why=''; oPart(id,'thread');
    var r=await api('/orders/'+encodeURIComponent(id)+'/say',x.pic?picBody(x):x.re?{text:x.t,rid:x.rid,re:x.re.id}:{text:x.t,rid:x.rid});
    if(mine!==ticket) return;
    if(r.body&&r.body.ok){
      if(x.pic) picKeep(x.pic);
      if(r.body.order&&r.body.order.id===id) oPut(r.body.order); else { await loadOrders(); if(mine!==ticket) return; }
      var q=oOut(id), i=q.indexOf(x); if(i>=0) q.splice(i,1);
      oPart(id,'thread');
      /* chat step 3: the words typed with a photo go after it, as the next line */
      if(x.pic&&x.then){ var wd=oWords(x.then), o2=oFind(id), y={t:x.then, w:wd, n:(o2?oSame(o2,wd):0)+q.filter(function(z){ return z.w===wd; }).length, at:new Date().toISOString(), state:'sending', rid:mintRid(), why:'', re:null}; x.then=''; q.push(y); oSend(id,y); }
    } else {
      /* S13: a line the network lost says only to check the connection (the bubble says Not sent); a refusal is worded from its code */
      /* chat step 3: a read found the photo landed while this send was out, so nothing is Not sent: the words typed with it go back in the box */
      if(x.pic&&oOut(id).indexOf(x)<0){ x.state='failed'; picLanded(id,x); return; }
      var why=r.body&&r.body.lost?tw('x.checkConn'):wErr(r.body,'msg.notSent');
      if(r.status&&r.status<500){ oRefused(id,x,why,r.body&&r.body.code); return; }
      x.state='failed'; x.why=why; oPart(id,'thread');
    }
  }
  /* WHAT HAPPENED, STEP BY STEP, folded: the record as the system's Journal, the newest first, under the thread a reader came back for */
  function oHist(o){
    var w=el('div','ohist'), h=o.history||[];
    if(o.replacement||o.replaces){
      var replacement=el('a','amb-pill amb-pill--sm amb-pill--quiet',tw(o.replacement?'ord.replaced':'ord.replaces'));
      replacement.href='#o='+encodeURIComponent(o.replacement||o.replaces);
      /* the page reads #o= once, at load, so the link opens the other order in place (the glance's way); the address stays for a long press */
      replacement.addEventListener('click',function(ev){ var rid=o.replacement||o.replaces; if(oFind(rid)){ ev.preventDefault(); oOpen(rid); } });
      w.appendChild(replacement);
    }
    if(!h.length) return w;
    var jl=el('div','ohist');
    h.slice().reverse().forEach(function(x){
      var p=el('p','amb-disclose__text'), t=el('time',null,stamp(x.at)); if(x.at) t.setAttribute('datetime',String(x.at));
      p.appendChild(t); p.appendChild(document.createTextNode(': ')); p.appendChild(el('span','ohist__t',histLine(x,o))); p.setAttribute('data-hist',''); jl.appendChild(p);
    });
    w.appendChild(oFolded(o,'oHist',tw('oh.hist'),h.length,jl));
    return w;
  }
  /* either side may cancel at any stage until the goods move. What ends the order stands last, in the system's danger action */
  function oFoot(o){
    var f=el('div','ofoot'), tp=oTap(o);
    if(view||!(oPayable(o)||o.status==='placed')) return f;
    if(+o.moved>0) f.appendChild(el('p','onote',tw('of.moved')));
    /* S6 fix: not while what they sent waits on him, which a cancelled order would leave with nobody to answer it */
    else if(oClaimed(o)>0.004) f.appendChild(el('p','onote',tw('of.checking',{rm:rm(oClaimed(o))})));
    else {
      if(oOfferOpen(o)){ f.appendChild(el('p','onote',tw('e.offerOpen'))); return f; }
      f.className+=' amb-settings';
      var ul=el('ul','amb-settings__list');
      if(o.status==='placed'&&!hold&&!(o.price&&o.price.state==='taken')){
        var amend=el('button','amb-action',tw('ord.amend')); amend.type='button';
        amend.addEventListener('click',function(){
          if(!oSoldHas(o.product,o.qty,!!(assoc&&o.forFriend))){ tapSaid(o,'amend',tw('ord.amendMissing')); oDraw(); return; }
          sheetOpen(o.product,o.qty,amend,o);
        });
        var la=el('li'); la.appendChild(amend); ul.appendChild(la);
      }
      var wb=el('button','amb-action amb-action--danger',tw('ord.cancel')); wb.type='button'; wb.setAttribute('data-yn','cancel:'+o.id);
      wb.addEventListener('click', function(){
        /* asked in a Sheet that restates the order, not by the browser's confirm; its yes is the request it always sent */
        ynCancel(oFind(o.id)||o, wb, 'cancel:'+o.id, async function(){
          var mine=ticket; var r=await api('/orders/'+encodeURIComponent(o.id)+'/cancel',{rid:ridFor(o.id+':cancel','')});
          if(mine!==ticket) return;
          if(r.body.ok) ridDone(o.id+':cancel');
          tapSaid(o,'withdraw',r.body.ok?'':wErr(r.body,'ord.notCancelled'));
          await loadOrders(); if(mine!==ticket) return; oDraw();
        });
      });
      var lw=el('li'); lw.appendChild(wb); ul.appendChild(lw); f.appendChild(ul);
      if((tp.k==='withdraw'||tp.k==='amend')&&tp.t) f.appendChild(statusLine(tp.t));
    }
    return f;
  }
  /* ---- F10: HOW WAS YOUR ORDER. Five stars, once every unit is with them, asked two days after the last handover by a
     banner and by a card on Home (for a phone with no banners), and answered on the order or on the card alike. The
     card asks while the handover is under two weeks old, as the banner does; the order asks for good. A rating stands:
     it is said as five marks, never asked again. His read-only view shows a rating and asks nothing. ---- */
  function rateOpen(o){ return movedAll(o)&&!o.norate&&!o.rating&&o.status!=='declined'&&o.status!=='cancelled'; }
  function dayMinus(n){ var p=klBits(new Date().toISOString()); return new Date(Date.UTC(+p.year,+p.month-1,+p.day)-n*864e5).toISOString().slice(0,10); }
  function rateDue(o){ var d=String(o.movedOn||''); return !view&&rateOpen(o)&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d)&&d<=dayMinus(2); }
  function rateHome(o){ return rateDue(o)&&String(o.movedOn)>dayMinus(14); }
  /* THE MOVE TO AMBIENT: the rating is the system's Rating, five radios whose stars are 44px targets, chosen once and then shown as
     its five marks and its words. A star's choice sends what the button's tap sent; the legend is the question, drawn on the order and read
     aloud only under Home's own heading */
  function rateGave(n){
    var p=el('p','amb-rating amb-rating--shown rgave'), s=el('span','amb-rating__stars'); s.setAttribute('aria-hidden','true');
    for(var i=1;i<=5;i++) s.appendChild(ambIcon('star',i<=n?'is-on':''));
    p.appendChild(s); p.appendChild(el('span','amb-rating__said',tw('rt.gave',{n:n})));
    return p;
  }
  function rateStrip(o,seen){
    var g=el('fieldset','amb-rating rstars'), st=el('span','amb-rating__stars');
    g.appendChild(el('legend',seen?'amb-field__label':'amb-vh',tw('rt.ask'))); g.appendChild(st);
    for(var i=1;i<=5;i++) (function(n){
      var l=el('label','amb-rating__star'), b=el('input','amb-rating__input'); b.type='radio'; b.name='rate-'+o.id; b.value=String(n); b.setAttribute('data-star',String(n));
      b.disabled=draft.rating===o.id;
      b.addEventListener('change',function(){ rateSend(o,n); });
      l.appendChild(b); l.appendChild(ambIcon('star')); l.appendChild(el('span','amb-vh',tw('rt.star',{n:n})));
      st.appendChild(l);
    })(i);
    return g;
  }
  /* A DOUBLE TAP RATES ONCE. When the answer is in, the rated card leaves Home and the next order's card slides under the
     finger, so the gesture's second tap would land on it and give an order a rating nobody chose, and a rating is never
     changed. The stars stand still for a second after an answer that took the card away (rated, or rated already). */
  async function rateSend(o,n){
    if(view||draft.rating||Date.now()<(draft.rateHold||0)) return;
    var key=o.id+':rate', mine=ticket;
    draft.rating=o.id;
    var r=await api('/orders/'+encodeURIComponent(o.id)+'/rate',{stars:n, rid:ridFor(key,String(n))});
    draft.rating=''; if(r.body&&(r.body.ok||r.body.code==='rated')) draft.rateHold=Date.now()+1000;
    if(mine!==ticket) return;
    /* a refusal is said under the stars; a rating that stands (rated already, on a retry) draws its marks instead */
    var b=r.body||{};
    if(b.ok) ridDone(key);
    tapSaid(o,'rate',b.ok?'':wErr(b,'rt.notSent'));
    if(!b.ok) rateDraw(o.id,n);   /* a refusal is said where the stars stand, before the re-read */
    await oReread(); if(mine!==ticket) return;
    rateDraw(o.id,n); oSync([o.id]); drawHome();
  }
  /* The rate part drawn again, and the focus kept. oSync leaves a part that holds the focus, and the star just tapped is
     inside this one: its answer or its refusal showed nothing until the focus went. The focus goes back to the star that
     was tapped, or to the marks once it is rated. */
  function rateDraw(id,n){
    var at=function(){ return pOrder.querySelector('.oscreen[data-order="'+id+'"] [data-part="rate"]'); }, s=at(), had=!!s&&s.contains(document.activeElement);
    oPart(id,'rate');
    if(!had) return;
    s=at();
    var f=s&&(s.querySelector('[data-star="'+n+'"]')||s.querySelector('.rgave'));
    if(f){ if(f.tagName!=='BUTTON') f.setAttribute('tabindex','-1'); try{ f.focus({preventScroll:true}); }catch(e){} }
  }
  function oRate(o){
    var w=el('div','orate');
    if(o.rating&&+o.rating.stars>=1){ w.appendChild(rateGave(+o.rating.stars)); return w; }
    if(!rateDue(o)) return w;
    w.appendChild(rateStrip(o,true));
    var tp=oTap(o); if(tp.k==='rate'&&tp.t) w.appendChild(statusLine(tp.t));
    return w;
  }
  /* a price they asked for, and our offer: the goods alone and the rate, open until a moment, Accept
     or No thanks. Delivery stays its own line, told at the acknowledgement as on any order. The page prices nothing. */
  function oOfferOpen(o){ var p=o.price; return !!p&&p.state==='offered'&&o.status==='placed'&&!!p.until&&new Date().toISOString()<=String(p.until); }
  /* one figure, the system's Tile: its label, the figure whole, and its note */
  function ambTile(label,value,note){
    var g=el('div','amb-tiles'), t=el('div','amb-tile');
    t.appendChild(el('span','amb-tile__label',label)); t.appendChild(el('span','amb-tile__figure',value));
    if(note){ var nt=el('span','amb-tile__delta amb-muted'); nt.appendChild(typeof note==='string'?document.createTextNode(note):note); t.appendChild(nt); }
    g.appendChild(t); return g;
  }
  /* A LATER WINDOW WE ASK OF THEM after we confirmed: theirs stands until they say yes */
  function oWinOpen(o){ var x=o.winOffer; return !!x&&x.state==='offered'&&(o.status==='acknowledged'||o.status==='ready')&&!!x.until&&new Date().toISOString()<=String(x.until); }
  function oPrice(o){
    var w=el('div','oprice'), p=o.price;
    if(oWinOpen(o)){
      var x=o.winOffer;
      w.appendChild(el('p','onote',tw('np.wAsk')));
      var wl=el('p','onote'); setW(wl,'np.cWin',{a:esch(winPart(x.slotSpan,0)), b:esch(winPart(x.slotSpan,1)), d:function(L){ return esch(ymdDay(winDay(x.slot),L)); }}); w.appendChild(wl);
      w.appendChild(el('p','onote',x.was&&x.wasSpan?tw('np.wTheirs',{a:winPart(x.wasSpan,0), b:winPart(x.wasSpan,1), d:function(L){ return ymdDay(winDay(x.was),L); }}):tw('np.wTheirsAsap')));
      w.appendChild(el('p','onote',tw('np.until',{t:Dd(stamp,x.until)})));
      if(!view){
        var wy=el('button','amb-pill amb-pill--sm',tw('np.wYes')); wy.type='button'; wy.disabled=draft.offerBusy===o.id;
        wy.addEventListener('click',function(){ offerAnswer(o,'take'); });
        var wn=el('button','amb-pill amb-pill--sm amb-pill--quiet',tw('np.wNo')); wn.type='button'; wn.disabled=draft.offerBusy===o.id;
        wn.addEventListener('click',function(){ offerAnswer(o,'pass'); });
        var wr=el('div','oact'); wr.appendChild(wy); wr.appendChild(wn); w.appendChild(wr);
      }
      return w;
    }
    if(!p||o.status!=='placed') return w;
    /* a tap's words here answer an open offer, so they go once it is withdrawn, lapsed or answered */
    var lapsed=p.state==='offered'&&!oOfferOpen(o), tp=oTap(o);
    /* HIS ACCEPT FOR THEIR YES, the whole order as he would agree it: the goods beside what they placed
       it at, his delivery charge and the window. Yes takes it; No thanks withdraws the order, at no cost */
    if(p.from==='accept'){
      if(p.state==='offered'&&!lapsed){
        w.appendChild(el('p','onote',tw('np.cAsk')));
        var same=Math.abs((+p.total||0)-(+o.total||0))<0.005;
        /* an order past the list was placed at no figure, so it was never placed at 0.00 */
        w.appendChild(ambTile(tw('np.cGoods'),rm(p.total),same?tw('np.cSame'):(+o.total||0)>0.004?tw('np.cWas',{rm:rm(o.total)}):''));
        var proposedQty=typeof p.qty==='number'?p.qty:+o.qty, proposedMode=p.mode||o.mode;
        if(Math.abs(proposedQty-(+o.qty||0))>0.0004) w.appendChild(el('p','onote',tw('np.cUnits',{q:Uq(proposedQty,oUnit(o))})));
        if(proposedMode!==o.mode) w.appendChild(el('p','onote',tw(proposedMode==='deliver'?'np.cWayDeliver':'np.cWayCollect')));
        if(proposedMode==='deliver') w.appendChild(el('p','onote',tw('np.cDeliv',{rm:rm(+p.delivery||0)})));
        if(p.slot&&p.slotSpan){ var wl=el('p','onote'); setW(wl,'np.cWin',{a:esch(winPart(p.slotSpan,0)), b:esch(winPart(p.slotSpan,1)), d:function(L){ return esch(ymdDay(winDay(p.slot),L)); }}); w.appendChild(wl); }
        w.appendChild(el('p','onote',tw('np.until',{t:Dd(stamp,p.until)})));
        if(!view){
          var cy=el('button','amb-pill amb-pill--sm',tw('np.cYes')); cy.type='button'; cy.disabled=draft.offerBusy===o.id;
          cy.addEventListener('click',function(){ offerAnswer(o,'take'); });
          var cn=el('button','amb-pill amb-pill--sm amb-pill--quiet',tw('np.cNo')); cn.type='button'; cn.disabled=draft.offerBusy===o.id;
          cn.addEventListener('click',function(){ offerAnswer(o,'pass'); });
          var cr=el('div','oact'); cr.appendChild(cy); cr.appendChild(cn); w.appendChild(cr);
        }
      }
      else w.appendChild(el('p','onote',tw(lapsed?'np.cLapsed':p.state==='withdrawn'?'np.cWithdrawn':'np.cTaken')));
      if(tp.k==='price'&&tp.t&&p.state==='offered'&&!lapsed) w.appendChild(statusLine(tp.t));
      return w;
    }
    if(p.state==='asked') w.appendChild(el('p','onote',tw('np.asked')));
    else if(p.state==='offered'&&!lapsed){
      var proposedQty=typeof p.qty==='number'?p.qty:+o.qty, proposedMode=p.mode||o.mode;
      w.appendChild(ambTile(tw('np.offer'),rm(p.total),tw('np.unit',{rm:rm(+(p.total/(proposedQty||1)).toFixed(2))})));
      if(Math.abs(proposedQty-(+o.qty||0))>0.0004) w.appendChild(el('p','onote',tw('np.cUnits',{q:Uq(proposedQty,oUnit(o))})));
      if(proposedMode!==o.mode) w.appendChild(el('p','onote',tw(proposedMode==='deliver'?'np.cWayDeliver':'np.cWayCollect')));
      if(proposedMode==='deliver'&&typeof p.delivery==='number') w.appendChild(el('p','onote',tw('np.cDeliv',{rm:rm(+p.delivery||0)})));
      if(p.slot&&p.slotSpan){ var wl=el('p','onote'); setW(wl,'np.cWin',{a:esch(winPart(p.slotSpan,0)), b:esch(winPart(p.slotSpan,1)), d:function(L){ return esch(ymdDay(winDay(p.slot),L)); }}); w.appendChild(wl); }
      w.appendChild(el('p','onote',tw('np.until',{t:Dd(stamp,p.until)})+' '+tw(proposedMode==='deliver'?'np.deliv':'np.collect')));
      if(!view){
        var ok=el('button','amb-pill amb-pill--sm',tw('np.accept')); ok.type='button'; ok.disabled=draft.offerBusy===o.id;
        ok.addEventListener('click',function(){ offerAnswer(o,'take'); });
        var no=el('button','amb-pill amb-pill--sm amb-pill--quiet',tw('np.pass')); no.type='button'; no.disabled=draft.offerBusy===o.id;
        no.addEventListener('click',function(){ offerAnswer(o,'pass'); });
        var r=el('div','oact'); r.appendChild(ok); r.appendChild(no); w.appendChild(r);
      }
    }
    else w.appendChild(el('p','onote',tw(lapsed?'np.lapsed':p.state==='passed'?'np.passed':p.state==='withdrawn'?'np.withdrawn':'np.taken')));
    if(tp.k==='price'&&tp.t&&p.state==='offered'&&!lapsed) w.appendChild(statusLine(tp.t));
    return w;
  }
  async function offerAnswer(o,how){
    if(view||draft.offerBusy) return;
    var key=o.id+':'+how, mine=ticket; draft.offerBusy=o.id; oPart(o.id,'price');
    /* the answer names the offer drawn, so a newer one is never answered unseen */
    var r=await api('/orders/'+encodeURIComponent(o.id)+'/'+how,{rid:ridFor(key,''), offer:(oWinOpen(o)?o.winOffer.id:(o.price&&o.price.id))||undefined});
    draft.offerBusy='';
    if(mine!==ticket) return;
    var b=r.body||{}; if(b.ok) ridDone(key);
    tapSaid(o,'price',b.ok?'':wErr(b,'np.notSent'));
    await loadOrders(); if(mine!==ticket) return; oDraw();
  }
  /* the foot of the record (Pay) is last, as the system's Foot stands: what ends the order, in foot, stands before it */
  var OPARTS={head:oHead, steps:oSteps, when:oWhen, money:oMoney, price:oPrice, again:oAgain, rate:oRate, thread:oThread, say:oSay, details:oDetails, hist:oHist, foot:oFoot, act:oAct};
  /* one part drawn: its name, hidden when empty, and the parts in the slice saying the reader's language inside a screen
     that says English (S13-L1) */
  /* one part drawn: its name, hidden when empty, and the parts in the slice saying the reader's language inside a screen
     that says English (S13-L1). Each part stands in the record's stack as a stack of its own, but the foot, which is the pane's */
  function oPartOf(k,o){ var n=OPARTS[k](o); if(!n.classList.contains('amb-foot')&&n.tagName!=='DETAILS') n.classList.add('amb-stack'); n.setAttribute('data-part',k); n.hidden=!n.childNodes.length; return n; }
  /* THE RECORD, one stack of the shell's two panes: its way back on a phone, then every part, the foot last */
  function oScreen(o){
    var s=el('section','amb-stack oscreen'); s.setAttribute('data-order',o.id);
    s.setAttribute('aria-label',tw('oh.aria',{a:Bq(o.product,o.qty,oUnit(o)), d:Dd(oDay,o.at)}));
    if(!oWide()){
      var back=el('button','amb-pill amb-pill--sm amb-pill--quiet oback'); back.type='button';
      back.appendChild(ambIcon('back','amb-icon--sm')); back.appendChild(document.createTextNode(tw('ord.yours')));
      back.addEventListener('click',function(){ var id=draft.oOpen; draft.oOpen=''; oDraw(); scrollClear(pOrder.querySelector('[data-row="'+id+'"]')); });
      s.appendChild(back);
    }
    Object.keys(OPARTS).forEach(function(k){ s.appendChild(oPartOf(k,o)); });
    return s;
  }
  /* THE PLACE IS THE SHELL'S TWO PANES (#pOrder is the split): the list of orders, then the open order. On a phone an open order is the whole tab and
     the list stands down; on a desk with nothing open the lead and New order stand in the second pane, and with an order open they head the list */
  function oPlace(){
    var id=oShownId(), o=oFind(id), open=!!(draft.oOpen&&o), wide=oWide();
    pOrder.classList.toggle('o-open',open);
    /* New is read against what this device had seen when the order was opened, and stays until it is left; the
       list is drawn after the open order is seen, so its row does not call a reply on screen waiting */
    if(draft.oShown!==id){ draft.oShown=id; draft.oSince={}; }
    draft.oStale='';
    if(o&&!(id in draft.oSince)) draft.oSince[id]=seenMark(o);
    if(o) seeIt(o);
    /* ORDERS LEADS WITH WHAT IS OWED: one figure and what it is on, New order at the end of the line; nothing owed is said in words. With no order open the
       list has the whole width, so a wide screen never keeps a half for a sentence */
    var col=el('div','amb-stack olistcol'), nb=oNewEl;
    if(orders.length&&!hold){
      var ow=orders.filter(oOwes), sum=ow.reduce(function(s,x){ return s+oToPay(x); },0), ld=el('div','amb-lede amb-lede--beside oledeb'), sy=el('div','amb-lede__say');
      if(sum>0.004){ var lf=el('p','amb-lede__figure ocol__pay',rm(sum)); sy.appendChild(lf); }
      sy.appendChild(el('p','amb-lede__line',ordersFailed?'':sum>0.004?tw(ow.length===1?'ord.payOn1':'ord.payOnN',{n:ow.length}):tw('ord.payNone')));
      ld.appendChild(sy); if(nb){ var la=el('div','amb-lede__acts'); la.appendChild(nb); ld.appendChild(la); }
      col.appendChild(ld);
    }
    if(oTopEl&&oTopEl.childNodes.length) col.appendChild(oTopEl);
    col.appendChild(el('h2','amb-section amb-vh',tw('ord.yours'))); col.appendChild(oList(id));
    spl().classList.toggle('amb-split--alone',!o);
    if(open&&!wide) col.hidden=true;
    oTabsShow();   /* on a phone the views stand down while an order is open, as its list does */
    /* the record's foot is the one main action beside an open order: New order then stands quiet */
    if(nb) nb.classList.toggle('amb-pill--quiet',wide&&!!o);
    spl().appendChild(col);
    if(o) spl().appendChild(oScreen(o));
  }
  /* the split is read where it stands: a shell that is drawn again leaves an older reference behind */
  function spl(){ return document.getElementById('oPanes'); }
  function oDraw(){ voiceAway(); if(!pOrder.querySelector('.olistcol')) return; spl().textContent=''; oPlace(); }
  /* S5 5.5: the orders that changed, patched where they stand. The list keeps every row that did not change; a row
     that did is drawn again and keeps the focus, holding nothing typed. The open order keeps any part holding the
     focus, and draft.oStale has the next poll draw it once the focus has left; a part that reads the same is left
     as it is, which is always the composer. Only an order opened or gone draws the place again. */
  function oShape(list){
    return [].map.call(list.children,function(x){
      if(x.tagName==='UL') return '['+[].map.call(x.children,function(li){ var w=li.getAttribute('data-wrap'), b=li.querySelector('[data-row]'); return w?'w:'+w:b?b.getAttribute('data-row'):li.textContent; }).join(',')+']';
      return x.getAttribute('data-row')||x.textContent;
    }).join('|');
  }
  /* the order's own node in a list, the pair where Order again stands beside the card; and the control in it that had focus, found again */
  function oNode(box,id){ var r=box.querySelector('[data-row="'+id+'"]'); return r&&r.parentNode&&r.parentNode.getAttribute&&r.parentNode.getAttribute('data-wrap')===id?r.parentNode:r; }
  function oRefocus(box,id,again){ var f=box.querySelector((again?'[data-again="':'button[data-row="')+id+'"]'); if(f) try{ f.focus({preventScroll:true}); }catch(e){} }
  function oSync(ids){
    var place=pOrder; if(!place.querySelector('.olistcol')) return;
    var shown=oShownId(), scr=place.querySelector('.oscreen'), sid=scr?scr.getAttribute('data-order'):'';
    if(sid!==shown){ oDraw(); return; }
    var ae=document.activeElement;
    if(scr&&ids.indexOf(sid)>=0){
      var o=oFind(sid);
      seeIt(o);
      draft.oStale='';
      Object.keys(OPARTS).forEach(function(k){
        var p=[].filter.call(scr.children,function(c){ return c.getAttribute('data-part')===k; })[0];
        if(!p) return;
        var n=oPartOf(k,o);
        if(n.outerHTML===p.outerHTML) return;
        if(p.contains(ae)) draft.oStale=sid; else p.replaceWith(n);
      });
    }
    var was=place.querySelector('[data-olist]'), nl=oList(shown);
    if(was&&oShape(was)!==oShape(nl)){
      var inn=ae&&was.contains(ae), fa=inn?ae.getAttribute('data-again'):null, fr=inn?fa||ae.getAttribute('data-row'):null;
      was.replaceWith(nl);
      if(fr) oRefocus(nl,fr,!!fa);
    } else if(was) ids.forEach(function(id){
      var r=oNode(was,id), n=oNode(nl,id);
      if(!r||!n||r.outerHTML===n.outerHTML) return;
      var had=r.contains(ae), ag=had&&ae.hasAttribute('data-again'); r.replaceWith(n);
      if(had) oRefocus(n.parentNode||nl,id,ag);
    });
  }
  /* the order already open is brought into view and seen, and its row patched: drawn again, it would lose what is
     being typed in it. A banner's tap comes here too, on an order the desk opened by itself or one left open. */
  function oOpen(id){
    /* S7 7.1: from wherever it was tapped (a row on Home, a banner, Sent), the order opens in its place */
    if(tab!=='order') placeShow('order');
    draft.oAuto=false;
    if(draft.oOpen!==id||!pOrder.querySelector('.oscreen[data-order="'+id+'"]')){ draft.oOpen=id; oDraw(); }
    else { seeIt(oFind(id)); oSync([id]); }
    scrollClear(pOrder.querySelector('.oscreen'));
  }
  /* clear of the sticky bar, which would otherwise sit over what was opened */
  function scrollClear(n){
    if(!n) return; var bw=document.getElementById('barw');
    try{ n.style.scrollMarginTop=Math.ceil((bw&&!bw.hidden?bw.getBoundingClientRect().bottom:0)+12)+'px'; n.scrollIntoView({block:'start'}); }catch(e){}
  }
  /* ---- S6 6.2: TO PAY NOW, with its due date and Pay, and what is overdue beneath it, each
     part with its own day: on Home since S7 7.1, where it headed the statement tab, and what is coming up is Home's
     Coming up. The figures are the publish's, sealed with the statement (payDue) and read here, never worked out: the
     site prices nothing. A part is a mark and a size. */
  function ymdAt(s){ var m=/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(String(s||'')); return m?Date.UTC(+m[1],+m[2]-1,+m[3]):null; }
  function dayName(s,L){ var t=ymdAt(s); if(t==null) return ''; var d=new Date(t); return day3(L)[d.getUTCDay()]+' '+dmyOf({day:d.getUTCDate(),month:d.getUTCMonth()+1,year:d.getUTCFullYear()},L); }
  function todayKL(){ var p=klBits(new Date().toISOString()); return p.year+'-'+('0'+p.month).slice(-2)+'-'+p.day; }
  function daysTo(s){ var t=ymdAt(s), n=ymdAt(todayKL()); return t==null||n==null?null:Math.round((t-n)/864e5); }
  /* a part is overdue from the day its goods went (since) and due is the last day it
     can be paid with ordering kept open. "Pay by Thu 1 Oct, in 3 days, to keep ordering.", and once the publish has
     sealed it late, "Overdue by 5 days." counted from that handover; of the first of several parts, "Pay the first by
     ..." or "The first is overdue by ...". A part past its day that the publish has not yet sealed late reads Today. */
  function dueWords(p,first){
    var n=p&&p.due?daysTo(p.due):null;
    if(n==null) return '';
    var from=p.since||p.gotOn||p.date, k=first?'first':'';
    if(lateNow(p)&&from) return tw('due.'+k+'Late',{n:Math.max(0,-(daysTo(from)||0))});
    return tw('due.'+k+(n<=0?'Today':n===1?'Tomorrow':'InN'),{d:Dd(dayName,p.due), n:n});
  }
  function unitFor(pr){ var P=prices&&prices.products&&prices.products.filter(function(x){ return x.product===pr; })[0]; return P?P.unit:'unit'; }
  /* "The rest of [cube] 2.5 units you received Wed 16 Sep": the rest where part of the order is paid; a part not yet
     received says when it was ordered. A part to come is Coming up's own row (partRow) */
  /* S13: the mark as a slot, so the sentence round it is one of the table's; {mark} is the symbol with its shape's name */
  /* a mark inside a sentence: its shape's name stands beside it, then a comma (Cube, 1 unit), said once; a variant's word and number are about the mark, and a reader hears them */
  function markHtml(pr,px){ var s=pvMark(el('span'),pr,px); s.lastChild.replaceWith(shapeName(pr),','); return s.innerHTML; }
  function partSpan(p){
    var k=(+p.whole>+p.rm+0.004?'part.rest':'part.')+(p.gotOn?'Got':p.date?'Ordered':'Bare')+(p.resale?'F':'');
    return setW(el('span'),k,{mark:markHtml(p.product,20), u:function(L){ return esch(unitsOf(p.qty,unitFor(p.product),L)); },
      d:function(L){ return ymdDay(p.since||p.gotOn||p.date,L); }});
  }
  /* A NOTE, WITH NO
     AMOUNT, that part of an order was paid from the reward, under the part it belongs to, keyed so a switch of language
     words it again. Only where the publish sealed a flag (payDue's cover, on one part only). The part's own figure is
     still what is owed, the cover already paid; a reward unit is valued at cost, so an amount figure here would give a
     customer salt's own cost per unit. The statement's order line carries the same note, with no amount either. */
  function coverTo(x,p){ if(x&&p&&p.cover) x.appendChild(setW(el('span','sub2 pcover'),'part.cover')); return x; }
  /* S6 6.7: the overdue figure, the line, and whether a claim waiting on him has lifted it. The owner's view holds too. */
  /* LATE ON THIS PHONE'S CLOCK AS WELL. The publish seals late, but only
     the Actions chain publishes, hourly at best and not at all on a red run, so a part whose last day has passed on this
     phone's Kuala Lumpur day is late here whether or not the publish has caught up. It only ever adds: a sealed late
     stands whatever the clock says, so a phone's date set back lifts nothing. What is overdue is the parts late now. */
  function lateNow(p){ return !!p&&(!!p.late||(!!p.due&&(daysTo(p.due)||0)<0)); }
  function odNow(){
    var ps=payDue&&payDue.now&&payDue.now.parts?payDue.now.parts.filter(lateNow):((payDue&&payDue.overdue&&payDue.overdue.parts)||[]);
    return {rm:+ps.reduce(function(t,x){ return t+(+x.rm||0); },0).toFixed(2), parts:ps};
  }
  function odRm(){ return odNow().rm; }
  /* S6 fix: WHAT IS STILL OVERDUE, less the money he has received since the statement was written that reaches it: a claim
     against the account, which the oldest parts, the overdue ones, take first, and an order's own claim on an overdue part
     (nowOf). His Received used to bring the hold back until the next publish, asking again for what he had just confirmed.
     A claim still waiting lifts the hold whatever its figure (his D9). */
  function odLeft(){ var od=odRm(); if(!(od>0.004)) return 0;
    var got=nowOf().filter(function(x){ return lateNow(x.p); }).reduce(function(t,x){ return t+x.back; },0);
    return Math.max(0,+(od-got).toFixed(2)); }
  /* S7 7.1: the places keep their names over the line; Home leads with what to pay, and Orders is the pay screen */
  function holdDue(){ return odLeft()>0.004&&!(sentWaiting()>0.004); }
  function setHold(){ hold=holdDue(); var st=stageNow(), was=hidePrices; hidePrices=st>=2; locked=st>=3;
    if(act){ hold=false; hidePrices=false; locked=false; }   /* their hold does not stop his order for them */
    if(was!==hidePrices&&(hidePrices||prices)) drawPrices();
    if(assoc&&rewardsEl) grey(rewardsEl,locked); }
  /* greyed out and out of reach: seen, never tapped or tabbed into */
  function grey(n,on){ n.classList.toggle('lockd',!!on); if(on) n.setAttribute('inert',''); else n.removeAttribute('inert'); }
  /* V5: THE ACCOUNT CLOSES IN STAGES, counted from the handover of the oldest part still
     overdue: past the term no new order (the hold), from pay.hide the prices are hidden, and from pay.lock the account is
     only for paying. A claim waiting on him lifts every stage, as it lifts the hold (D9). 0 open, 1 held, 2 prices
     hidden, 3 locked. */
  /* the late parts still unpaid once what he received since the publish is taken off, oldest first (Fable's review): a part
     paid since is never what locks the account or dates its warning */
  function odOpen(){ return nowOf().filter(function(x){ return x.p&&lateNow(x.p)&&x.back<(+x.p.rm||0)-0.004; }).map(function(x){ return x.p; }); }
  function odDays(){ var n=-1; odOpen().forEach(function(p){ var f=p.since||p.gotOn||p.date; if(f){ var d=-(daysTo(f)||0); if(d>n) n=d; } }); return n; }
  function stageNow(){ if(!hold) return 0; var d=odDays(), P=payDue||{};
    return P.lock!=null&&d>=P.lock?3:P.hide!=null&&d>=P.hide?2:1; }
  function isoPlus(s,n){ var t=ymdAt(s); return t==null?null:new Date(t+n*864e5).toISOString().slice(0,10); }
  /* what they lose next and when, under To pay now while the hold stands */
  function stageNote(){
    var st=stageNow(), P=payDue||{}, f=null;
    if(!st) return '';
    odOpen().forEach(function(p){ var x=p.since||p.gotOn||p.date; if(x&&(!f||x<f)) f=x; });
    if(st===3) return tw('st.locked',{rm:rm(odLeft())});
    if(st===2) return P.lock!=null?tw('st.lock',{d:Dd(dayName,isoPlus(f,P.lock))}):'';
    return P.hide!=null?tw('st.prices',{d:Dd(dayName,isoPlus(f,P.hide)), l:Dd(dayName,isoPlus(f,P.lock!=null?P.lock:P.hide))}):'';
  }
  function odNote(od){
    var n=el('span'), ps=od.parts||[];
    if(ps.length===1){ n.appendChild(partSpan(ps[0])); n.appendChild(document.createTextNode('. '+dueWords(ps[0]))); coverTo(n,ps[0]); }
    else n.appendChild(document.createTextNode(tw(payDue&&payDue.term===1?'pay.odManyDay':'pay.odMany',{n:ps.length, t:payDue&&payDue.term})+' '+dueWords(ps[0],true)));
    return n;
  }
  /* ---- S6 6.5 (his D7): A CLAIM IS NEVER PAID UNTIL HE SAYS SO. What they said they sent on To pay now (the account's
     claims) and on an order (claimed) reads "sent, waiting for us to confirm" until his Received or Not found, each
     shown when it comes. To pay now is the sealed figure; Pay asks only for what no claim waits on, and for nothing he
     has received since the statement was written, so money already sent is not asked for twice. */
  function sumOf(list){ return +list.reduce(function(n,c){ return n+(+c.amount||0); },0).toFixed(2); }
  function acctWaiting(){ return sumOf(claims.filter(function(c){ return c&&c.state==='waiting'; })); }
  function acctSince(){ return claims.filter(function(c){ return c&&c.state==='received'&&String(c.answered||'')>liveAt; }); }
  /* ---- S6 fix: THE SAME MONEY IS NEVER ASKED FOR TWICE, from To pay now and from an order. A part of To pay now is a row
     on the book as it stood at publish, and an order's row is one of them once its goods have gone: the part whose day is
     the one its key names (rowOn) and whose whole figure, goods and delivery, is the order's, on the friend's bucket or not.
     To pay now nets what was sent on such an order, waiting or received since the statement was written; the order nets
     what was sent against the account that reaches its row, walking the parts in the order they are sealed, oldest first,
     which is the order the desk's allocation takes them in (claimAlloc). ---- */
  function oSince(o){ return (o.payments||[]).filter(function(x){ return x&&x.claim==='received'&&String(x.answered||'')>liveAt; }); }
  /* ---- V2: AN ORDER AT READY IS DUE AT ONCE, AND TO PAY NOW IS AN INVOICE. A line for
     each order at Ready still owing, read off the order itself (all that is left on it: its goods and delivery less what
     is paid), so it is due the moment he taps Ready rather than at the next publish; a line for each part the publish
     sealed that no order at Ready accounts for. The lines run in the order the desk books money sent against the account
     (claimAlloc, the orders at Ready named): the rows with goods out, oldest first, then the orders at Ready with nothing
     handed over, oldest first; that money is spread over them in that order, each to what is left on it, so each line's
     Less sent is what the desk will book there. An order at Ready whose row is not on the book yet (no rowOn) takes none
     of it, as the desk's allocation cannot reach it either. The hold still reads the sealed parts alone (back): due is
     not overdue, and an order at Ready unpaid holds nothing. ---- */
  function readyDue(o){ return !!o&&o.status==='ready'&&dueOf(o)>0.004; }
  function nowOf(){
    var out=((payDue&&payDue.now&&payDue.now.parts)||[]).map(function(p){ return {p:p, o:null, fig:+p.rm||0, own:0, acct:0}; });
    orders.forEach(function(o){
      if(!o.rowOn||['cancelled','declined'].indexOf(o.status)>=0) return;
      var w=+((+o.total||0)+(+o.delivery||0)).toFixed(2);
      for(var i=0;i<out.length;i++){ var p=out[i].p;
        if(!out[i].o&&p.date===o.rowOn&&Math.abs((+p.whole||0)-w)<0.005&&!!p.resale===!!o.forFriend){ out[i].o=o; break; } }
    });
    orders.forEach(function(o){ if(readyDue(o)&&!out.some(function(x){ return x.o===o; })) out.push({p:null, o:o, fig:0, own:0, acct:0}); });
    out.forEach(function(x,i){ var o=x.o; x.i=i;
      if(readyDue(o)){ x.fig=dueOf(o); x.own=Math.min(x.fig,oClaimed(o)); }
      else if(o) x.own=Math.min(x.fig,+(oClaimed(o)+sumOf(oSince(o))).toFixed(2));
    });
    function grp(x){ return !x.p&&!((+x.o.moved||0)>0)?1:0; }
    function day(x){ return String((x.p?x.p.date:x.o.rowOn)||'9999'); }
    out.sort(function(a,b){ return grp(a)-grp(b)||day(a).localeCompare(day(b))||a.i-b.i; });
    var left=+(acctWaiting()+sumOf(acctSince())).toFixed(2);
    out.forEach(function(x){ if(!x.p&&!x.o.rowOn) return;
      var t=+Math.max(0,Math.min(left,x.fig-x.own)).toFixed(2); x.acct=t; left=+(left-t).toFixed(2); });
    /* what reaches a sealed part, for the hold: money on an order at Ready goes to its handed part first */
    out.forEach(function(x){ x.back=!x.p?0:readyDue(x.o)?Math.min(+x.p.rm||0,+(oClaimed(x.o)+sumOf(oSince(x.o))+x.acct).toFixed(2)):+(x.own+x.acct).toFixed(2); });
    return out;
  }
  function oAcct(o){ var x=nowOf().filter(function(y){ return y.o===o; })[0]; return x?x.acct:0; }
  function invTotal(lines){ return Math.max(0,+lines.reduce(function(t,x){ return t+x.fig-x.own-x.acct; },0).toFixed(2)); }
  function acctToPay(){ return invTotal(nowOf()); }
  function sentWaiting(){ return +(acctWaiting()+orders.reduce(function(n,o){ return n+(['cancelled','declined'].indexOf(o.status)>=0?0:oClaimed(o)); },0)).toFixed(2); }
  /* the lines under To pay now: what waits on him, and his answers since the statement was written, or in the last fortnight.
     V2: the invoice's Less sent carries what reaches its lines, so the first two are said only where it does not carry all of it */
  /* more was sent than these lines carry, so it is said whole on a line of its own and never as a second figure beside it */
  function sentPast(lines){ return invSent(lines||[]).rm+0.004<+(sentWaiting()+sumOf(acctSince())).toFixed(2); }
  function claimLines(lines){
    var out=[], sw=sentWaiting(), rc=acctSince();
    if(sentPast(lines)){
      if(sw>0.004) out.push(tw('cl.waiting',{rm:rm(sw)}));
      rc.forEach(function(c){ out.push(tw('cl.received',{rm:rm(c.amount), d:Dd(oDay,c.answered)})); });
    }
    /* S6 fix: likewise only while nothing was sent since and To pay now still asks for something */
    claims.filter(function(c){ return c&&c.state==='notfound'&&Date.now()-Date.parse(c.answered||c.at)<14*864e5&&acctToPay()>0.004
      &&!claims.some(function(y){ return y&&String(y.at)>String(c.answered||c.at); }); })
      .forEach(function(c){ out.push(tw('cl.notFound',{rm:rm(c.amount), d:Dd(oDay,c.at)})); });
    return out;
  }
  /* A LINE OF THE INVOICE: what it is and what it adds up from. An order at Ready reads the order: its size, its goods,
     delivery and what is paid. A part reads what the publish sealed (V2): the units handed over at the rate, their goods
     and delivery, and what is paid on the row, adding up to its figure; one sealed before V2 has its figure alone. */
  function invOf(x){
    var o=x.o, p=x.p;
    if(readyDue(o)){ var q=o.closed&&+o.closed.qty>0?+o.closed.qty:(+o.qty||0);
      return {product:o.product, q:q, rate:q>0?+((+o.total||0)/q).toFixed(2):0, friend:!!o.forFriend, goods:+o.total||0, deliv:+o.delivery||0, less:+o.paid||0, split:true}; }
    var sp=typeof p.goods==='number';
    return {product:p.product, q:sp?(+p.got||0):(+p.qty||0), rate:+p.rate||0, friend:!!p.resale,
      goods:sp?+p.goods:(+p.rm||0), deliv:sp?(+p.deliv||0):0, less:sp?(+p.less||0):0, split:sp};
  }
  function isoDay(iso){ if(!iso) return ''; try{ var p=klBits(iso); return p.year+'-'+('0'+p.month).slice(-2)+'-'+p.day; }catch(e){ return ''; } }
  /* when a line is due: in a word or three on Home, and whole on the
     pay sheet, after when the goods went or the order was made ready. An order at Ready is due now unless its handed part is
     already late, which is overdue as it was. */
  function dueShort(p){
    var n=p&&p.due?daysTo(p.due):null; if(n==null) return '';
    var from=p.since||p.gotOn||p.date;
    if(lateNow(p)&&from) return tw('dueS.Late',{n:Math.max(0,-(daysTo(from)||0))});
    return n<=0?tw('dueS.Today'):tw('dueS.By',{d:Dd(dayName,p.due)});
  }
  function invWhen(x,full){
    var o=x.o, p=x.p, now=readyDue(o)&&!(p&&lateNow(p));
    if(!full) return now?tw('dueS.Now'):dueShort(p);
    var rd=readyDue(o)?(movedAll(o)?o.movedOn:isoDay(firstAt(o,'ready'))):'', got=p&&(p.since||p.gotOn),
        at=rd?tw(movedAll(o)?'inv.gotOn':'inv.readySince',{d:Dd(ymdDay,rd)}):got?tw('inv.gotOn',{d:Dd(ymdDay,got)}):'',
        due=now?tw('due.Now'):dueWords(p);
    return at&&due?at+' '+due:at||due;
  }
  /* PHASE 7A: HOME SHOWS THREE LINES and the rest stand behind "N more"; the sheet shows all of them */
  var HOME_LINES=3, invMoreOpen=false;
  /* the pay sheet's "What this pays", in the system's parts: a row to each line (its sentence with its mark, when it is due and any
     cover under it, its figure at the right), then the sum the lines make as a group of read-only settings, the total last and heavier. Home's own lines
     are invHome (place A); this is the whole line. */
  function invNode(lines,full){
    var box=el('div','inv amb-stack'), ul=el('ul','amb-list amb-list--ruled'), T={goods:0,deliv:0,less:0,sent:0}, split=true,
        wait=lines.some(function(x){ return x.o&&oClaimed(x.o)>0.004&&x.own>0.004; })||(acctWaiting()>0.004&&lines.some(function(x){ return x.acct>0.004; }));
    lines.forEach(function(x){
      var d=invOf(x), mk=markHtml(d.product,20), u=function(Lg){ return esch(unitsOf(d.q,unitFor(d.product),Lg)); },
          lab=full&&d.split&&d.rate>0?setW(el('span'),d.friend?'inv.lineF':'inv.line',{mark:mk, u:u, rate:esch(rm(d.rate))})
            :setW(el('span'),d.friend?'part.BareF':'part.Bare',{mark:mk, u:u});
      var sub=el('span'), when=invWhen(x,full), late=!!x.p&&lateNow(x.p);
      if(when) sub.appendChild(el('span',late?'amb-neg':null,when));
      if(full&&d.split){
        var det=[[tw('om.goods'),d.goods],[tw('sh.delivery'),d.deliv],[tw('inv.lessPaid'),d.less]].filter(function(q,i){ return i===0||q[1]>0.004; });
        if(det.length>1) sub.appendChild(el('span','invd',(when?'. ':'')+det.map(function(q){ return q[0]+' '+rm(q[1]); }).join(', ')));
      }
      coverTo(sub,x.p);
      ul.appendChild(hRow({tag:'li', title:lab, sub:sub, amount:rm(x.fig)}));
      T.goods+=d.goods; T.deliv+=d.deliv; T.less+=d.less; T.sent+=x.own+x.acct; split=split&&d.split;
    });
    box.appendChild(ul);
    var sent=+T.sent.toFixed(2), g=el('div','amb-settings obill'), gl=el('ul','amb-settings__list');
    function srow(k,v,f,cls){
      var li=el('li'), r=el('div','amb-setting'+(cls?' '+cls:'')), nm=el('span','amb-setting__name',k);
      if(f) nm.appendChild(el('span','obill__sub',f));
      r.appendChild(nm); r.appendChild(el('span','amb-setting__value',v)); li.appendChild(r); gl.appendChild(li); return r;
    }
    if(split){ srow(tw('om.goods'),rm(T.goods)); if(T.deliv>0.004) srow(tw('sh.delivery'),rm(T.deliv)); if(T.less>0.004) srow(tw('inv.lessPaid'),rm(T.less)); }
    if(sent>0.004) srow(tw('inv.lessSent'),rm(sent),tw(wait?'om.waiting':'om.received'));
    srow(tw('inv.total'),rm(invTotal(lines)),'','obill__total invtot');
    g.appendChild(gl); box.appendChild(g);
    return box;
  }
  /* S7 7.1: TO PAY NOW IS HOME'S FIRST ANSWER, so it answers even when it is nothing: a new account says there is nothing
     on it yet, and an account owing nothing now says so, with no Pay. Over the line (setHold) it says, in the pay
     screen's own words, to pay the overdue amount first; the pay screen itself is Orders'. Built afresh and put on the
     page only where it reads differently, so a poll never takes a tap's focus from its Pay. V2: the figure is the
     invoice's Total, its lines beneath it and the one Pay for it; each line says its own day, so the note under the
     figure and the Overdue list under it went. */
  function hStat(label,value){ var d=el('div','amb-stat'); d.appendChild(el('span','amb-stat__label',label)); d.appendChild(el('span','amb-stat__value',value)); return d; }
  /* what Home leads with is Ambient's lede, one label and one figure, where a stat tile stood */
  function hLede(label,value){ var d=el('div','amb-lede'); d.appendChild(el('p','amb-lede__label',label)); d.appendChild(el('p','amb-lede__figure',value)); return d; }
  function hSay(t,id,cls,live){ var d=el('div','amb-prose'), q=el('p',cls||null,t); if(id) q.id=id; if(live) q.setAttribute('role','status'); d.appendChild(q); return d; }
  function hNote(t,id){ var n=el('div','amb-notice amb-notice--warn'); if(id) n.id=id; n.appendChild(ambIcon('info')); n.appendChild(el('span',null,t)); return n; }
  /* the invoice's lines on Home, a row each: its mark and size, when it is due (a word of the second line, overdue in the neg tone), its
     figure; Less sent where something was sent, a row of its own; the lines past the third fold behind "N more", a quiet pill that opens
     them and stays as it was across a poll (was the Plan recipe's details) */
  function invHome(lines){
    var rows=[], rest=[], S=invSent(lines);
    lines.forEach(function(x,i){
      var d=invOf(x), late=!!x.p&&lateNow(x.p), when=invWhen(x,false), sub=el('span');
      if(when) sub.appendChild(el('span',late?'amb-neg':null,when));
      if(x.p&&x.p.cover){ if(when) sub.appendChild(document.createTextNode('. ')); sub.appendChild(setW(el('span'),'part.cover')); }
      var r=hRow({tag:'li', attrs:{'data-inv':String(i)}, thumb:markThumb(d.product), title:bookTitle(d.product,d.q,unitFor(d.product),d.friend?' '+tw('part.BareF',{mark:'', u:''}).trim():''), sub:sub, amount:rm(x.fig)});
      if(i>=HOME_LINES){ r.hidden=!invMoreOpen; r.classList.add('invrest'); rest.push(r); }
      rows.push(r);
    });
    if(S.rm>0.004){ var ic=el('span','amb-thumb'); ic.setAttribute('aria-hidden','true'); ic.appendChild(ambIcon('send'));
      rows.push(hRow({tag:'li', attrs:{'data-inv':'sent'}, thumb:ic, title:tw('inv.lessSent'), sub:S.wait?tw('om.waiting'):'', amount:rm(S.rm)})); }
    var ul=el('ul','amb-list amb-list--card'); rows.forEach(function(r){ if(r.tagName==='LI') ul.appendChild(r); else { var li=el('li'); li.appendChild(r); ul.appendChild(li); } });
    var box=el('div','hinv'); box.appendChild(ul);
    if(rest.length){
      var mb=el('button','amb-pill amb-pill--quiet amb-pill--sm',tw('inv.more',{n:rest.length})); mb.type='button'; mb.id='invMore'; mb.setAttribute('aria-expanded',String(invMoreOpen));
      mb.addEventListener('click',function(){ invMoreOpen=!invMoreOpen; mb.setAttribute('aria-expanded',String(invMoreOpen)); rest.forEach(function(r){ r.hidden=!invMoreOpen; }); });
      box.appendChild(mb);
    } else invMoreOpen=false;
    return box;
  }
  function payHeadNode(){
    var box=el('div'); box.id='payHead';
    var lines=nowOf(), tot=invTotal(lines), said=bundle?claimLines(lines):[], fr=fresh();
    var bad=liveBad(), old=staleNow();
    box.hidden=!bundle||!(old||bad||fr||payDue||lines.length||said.length);
    if(box.hidden) return box;
    /* 7D4: the figures are as of the last read, so the line stands where they and the Pay would */
    if(old){ box.appendChild(staleNode()); return box; }
    /* C15: an account that could not be read leads with that, never with nothing to pay */
    if(bad) box.appendChild(unreadNode(bad,bad==='acct.unread'?retryAccount:null));
    if(lines.length){
      var st=hLede(tw('pay.now'),rm(tot)), lk=lateKeep(); st.setAttribute('data-now',tot>0.004?'owing':'clear'); box.appendChild(st);
      /* ONE LINE, THEN THE ONE PAY (his yes of 27 Dec 2026): the pay sheet's What this pays holds the rows whole. Where no Pay is drawn, his read-only view or everything
         sent already, no sheet can show them, so they stand here as they did */
      if(payOn(lines,tot)){ box.appendChild(payLine(lines,lk)); box.appendChild(payNowBtn(tot)); }
      else { box.appendChild(invHome(lines)); if(lk&&tot>0.004) box.appendChild(hSay(lk,'lateKeep')); }
      if(hold) box.appendChild(hNote(tw('pay.hold',{rm:rm(odLeft())})));
      var sn=stageNote(); if(sn) box.appendChild(hSay(sn,'stageNote'));
    }
    else if(fr){ var f0=hLede(tw('pay.toPay'),rm(0)); f0.setAttribute('data-now','clear'); box.appendChild(f0); box.appendChild(hSay(tw('acct.nothing'),'','',true)); }
    /* C18: nothing to pay is said once, never over 0 */
    else if(payDue&&!bad) box.appendChild(hSay(tw('pay.nothing'),'','pnil',true));
    said.forEach(function(t){ box.appendChild(hSay(t,'','',true)); });
    return box;
  }
  /* V5c: the terms of paying late, off the sealed term, lock and window; nothing where the statement predates them */
  function lateKeep(){ var P=payDue; if(!P||typeof P.term!=='number') return ''; return tw(P.term===1?'late.keepDay':'late.keep',{t:P.term}); }
  function lateFull(){ var P=payDue; if(!P||typeof P.term!=='number'||typeof P.lock!=='number'||typeof P.window!=='number') return '';
    return tw('late.full',{s:P.term+1, l:P.lock, w:P.window}); }
  /* HOME LEADS WITH THE ONE ACTION (Phase 7a; since 27 Dec 2026 it stands in the page straight under its figure at every width, never in a foot or the dock too).
     Something to pay now, and not his read-only view of an account (no Pay there), draws the one filled Pay. S6 6.4: it opens the pay sheet on what is to pay now,
     the one road for Home's Pay. */
  function payOn(lines,tot){ return !view&&tot>0.004&&lines.length>0; }
  /* what the figure is for, in one line: the one order's size and when it is due, or how many there are and when the first is; what they sent that is not off it yet; and
     what paying in time keeps (V5c). Overdue is in the loss colour, as its row was */
  function payLine(lines,lk){
    var late=lines.filter(function(x){ return x.p&&lateNow(x.p); })[0], x=late||lines[0], one=lines.length===1, d=invOf(x), when=invWhen(x,false), p=el('p','payline'), box=el('div','amb-prose');
    var u=bookUnits(d.product,d.q,unitFor(d.product)), lead=one?(d.friend?tw('part.BareF',{mark:'', u:u}).trim():u):tw('ho.lineN',{n:lines.length});
    p.appendChild(document.createTextNode(lead+(when?', ':'.')));
    if(when){ p.appendChild(el('span',late?'amb-neg':null,one?lcFirst(when):tw('ho.lineFirst',{w:lcFirst(when)}))); p.appendChild(document.createTextNode('.')); }
    if(one&&x.p&&x.p.cover){ p.appendChild(document.createTextNode(' ')); p.appendChild(setW(el('span'),'part.cover')); p.appendChild(document.createTextNode('.')); }
    var S=invSent(lines); if(S.rm>0.004&&!sentPast(lines)){ var ss=el('span',null,S.wait?tw('cl.waiting',{rm:rm(S.rm)}):tw('inv.lessSent')+' '+rm(S.rm)+'.'); ss.setAttribute('data-inv','sent'); p.appendChild(document.createTextNode(' ')); p.appendChild(ss); }
    if(lk){ var k=el('span',null,lk); k.id='lateKeep'; p.appendChild(document.createTextNode(' ')); p.appendChild(k); }
    box.appendChild(p); return box;
  }
  /* what of these lines is sent and not off the book yet, and whether any of it still waits for him */
  function invSent(lines){
    return {rm:+lines.reduce(function(t,x){ return t+x.own+x.acct; },0).toFixed(2),
      wait:lines.some(function(x){ return x.o&&oClaimed(x.o)>0.004&&x.own>0.004; })||(acctWaiting()>0.004&&lines.some(function(x){ return x.acct>0.004; }))};
  }
  function payNowBtn(tot){
    var pb=el('button','amb-pill amb-pill--block',tw('pay.h')); pb.type='button'; pb.id='payNow'; pb.setAttribute('aria-label',tw('pay.payRm',{rm:rm(tot)}));   /* its figure stands over it, so the word is enough; a reader hears both */
    pb.setAttribute('data-back','pay:now');
    pb.addEventListener('click',function(){ openPay(acctCtx(),pb,'pay:now'); });
    return pb;
  }
  /* MORE, AND WHERE ITS PARTS STAND. In one column they are folded under one head that names what it holds and how many wait there, so nothing in it is a surprise; in two
     columns (from 720px where there is the height, always from 960px) they stand in the second with no fold. A part with nothing draws nothing and is not named; with none, no head. */
  var HMORE=['hComing','hRate','hSupply','hPool','hReward','hYear'];
  function morePlace(){
    var m=document.getElementById('hMore'), b=document.getElementById('hMoreBody'); if(!m||!b) return;
    var one=window.innerWidth<720||(window.innerWidth<960&&window.innerHeight<640), to=one?b:m.parentNode, said=[];
    HMORE.forEach(function(id){
      var n=document.getElementById(id); if(!n) return;
      if(n.parentNode!==to) to.appendChild(n);
      if(!n.firstChild) return;
      var c=n.querySelectorAll('[data-row],[data-part]').length;
      said.push(id==='hComing'?tw('hc.h')+' '+c:id==='hRate'?(c>1?tw('ho.rateN',{n:c}):tw('ho.rate1')):tw({hSupply:'av.h',hPool:'hp.h',hReward:'ho.reward',hYear:'hy.h'}[id]));
    });
    var line=document.getElementById('hMoreLine'), t=said.join(', '); if(line.textContent!==t) line.textContent=t;
    m.hidden=!one||!said.length; grey(m.firstElementChild,locked);
  }
  window.addEventListener('resize',morePlace);
  function drawPayHead(){
    var was=document.getElementById('payHead'), n=payHeadNode(); if(was&&was.outerHTML!==n.outerHTML) was.replaceWith(n);
    nothingDraw();
    cBar();
    glanceDraw();
  }
  /* S6 6.2: WHAT IS COMING UP BEYOND THE ORDERS. Home's Coming up lists the site's orders agreed and not handed over; a
     part the publish sealed that no order of theirs accounts for (a row he entered on the desk) stands under them, with
     its due day and never a Pay. An order is its part when the part is on the day its row is (rowOn), of its mark and
     size, and on the friend's bucket or not. */
  function ackDayOf(x){ var h=(x.history||[]).filter(function(e){ return e&&e.status==='acknowledged'&&e.by==='desk'&&!e.note; });
    if(!h.length) return ''; var p=klBits(h[h.length-1].at); return p.year+'-'+('0'+p.month).slice(-2)+'-'+p.day; }
  function redatedFrom(x,p){ return !!x.wantBy&&(+x.moved||0)>0&&!!x.rowOn&&p.date<x.rowOn&&p.date===ackDayOf(x)
    &&String(x.movedOn||'')>=String(liveAt||'').slice(0,10); }
  function comingParts(){
    var used={};
    return ((payDue&&payDue.coming&&payDue.coming.parts)||[]).filter(function(p){
      var o=orders.filter(function(x){ return !used[x.id]&&x.rowOn&&(x.rowOn===p.date||redatedFrom(x,p))&&['cancelled','declined'].indexOf(x.status)<0
        &&(x.product||'salt')===(p.product||'salt')&&Math.abs((+x.qty||0)-(+p.qty||0))<1e-9&&!!x.forFriend===!!p.resale; })[0];
      if(o){ used[o.id]=1; return false; }
      return true;
    });
  }

  /* the rails' own names, never translated; cash is words, the table's */
  var METHOD_WORDS={transfer:'DuitNow Transfer', qr:'DuitNow QR', jompay:'JomPAY', tngbiz:"Touch 'n Go Business"};
  function acct(key){ return PAY.filter(function(a){return a.key===key;})[0]; }
  function methodWord(m,a,L){ var x=acct(a), w=m==='cod'?wordIn(L||LANG,'pay.cod'):(METHOD_WORDS[m]||m);
    return x&&m!=='tngbiz'?fill(wordIn(L||LANG,'pay.mTo'),{m:w, a:x.name}):w; }
  /* ---- S6 6.4: THE PAY SHEET ----------------------------
     Every Pay opens it: To pay now's, an order's, the held page's. The figure and what it is for, All or Part of it,
     then the ways, Transfer, Scan a code or JomPAY, as the system's Option tiles. THE ACCOUNT THEY LAST SENT TO IS CHOSEN AS IT OPENS (his yes
     of 27 Dec 2026, over his D8, under which none was chosen for them), read off their own claims (payLast), said to be the last used, and only while
     the sheet can draw it: then the sheet is short, that account's details and I have paid lit, and each other question is a row that opens where it
     stands. With no history, an account suspended since or accounts that could not be read, nothing is chosen for them and the sheet is whole: they
     choose which of his accounts to pay into, from the accounts the sheet can draw, so a suspended one is never offered.
     THE SHEET DRAWS EVERYTHING ITSELF AND LINKS NOWHERE: GET /pay/accounts, on their own session,
     answers per account only what its rails need (the code as its modules, the account number and bank, the biller code
     and Ref-1), read by the Worker out of their sight; the sheet draws the code, shows the numbers with Copy, and the
     filled pill is I have paid on every rail. Their username is the reference on a code and on Transfer, never on JomPAY.
     The number and the rest are NEVER IN GIT: the repo is public, and stmt/pay.js holds names and rails only. The figure
     is fixed as the sheet opens, so a poll landing while they pay cannot move it. */
  var paySh=document.getElementById('paySheet'), PS=null;
  var PAYX={}, payNumAsked=false, payNumAt=0;
  /* asked as a sheet opens, on their own session (his read-only view has none and asks nothing), one ask at a time and again only
     once the last answer is a minute old (PAY_FRESH_MS); an answer that did not come lets the next open ask again. Every field is
     read again below, whatever the Worker sent. WITH IT, down: which accounts are under maintenance now, read live;
     each is laid on PAY's flag, so payInto never offers one, a bank chosen before the answer included. No down leaves the flags as they were. */
  function payNumLoad(){
    if(payNumAsked||view||!session||Date.now()-payNumAt<PAY_FRESH_MS) return;
    payNumAsked=true;
    api('/pay/accounts').then(function(r){
      payNumAsked=false;
      var a=r.body&&r.body.ok&&r.body.accounts, dn=r.body&&r.body.ok&&r.body.down;
      if(!a||typeof a!=='object'){ if(PS&&PS.step==='pay'&&!(document.activeElement&&document.activeElement.id==='payAmt')) drawPay(); return; }
      PAYX=a; payNumAt=Date.now();
      if(dn&&typeof dn==='object') PAY.forEach(function(x){ if(typeof dn[x.key]==='boolean') x.maintenance=dn[x.key]; });
      if(PS&&PS.step==='pay') drawPay();
    });
  }
  var PAY_FRESH_MS=60000;
  function numOf(key){
    var x=PAYX[key], n=x&&typeof x.number==='string'?x.number:'';
    return /^[0-9]{10,15}$/.test(n)?n:'';
  }
  /* the code's modules, a square of 21 to 73 rows of 0 and 1 (versions 1 to 14), or null */
  function rowsOf(key){
    var x=PAYX[key], r=x&&x.rows, n=r&&r.length;
    if(!(n>=21&&n<=73)) return null;
    for(var i=0;i<n;i++) if(typeof r[i]!=='string'||r[i].length!==n||/[^01]/.test(r[i])) return null;
    return r;
  }
  function jomOf(key){
    var x=PAYX[key], b=x&&x.biller, f=x&&x.ref1;
    return typeof b==='string'&&/^[0-9A-Za-z]{1,12}$/.test(b)&&typeof f==='string'&&/^[0-9A-Za-z-]{1,30}$/.test(f)?{biller:b, ref1:f}:null;
  }
  function groupFours(n){ var o=[]; for(var i=0;i<n.length;i+=4) o.push(n.slice(i,i+4)); return o.join(' '); }
  var GL=__GLYPH__;
  function glyph(name,px){ var s=psym('_',px); s.setAttribute('class','psym glyph'); s.firstChild.setAttribute('d',GL[name]); return s; }
  /* the accounts a rail can be paid into: the account is on that rail, not suspended, and the Worker gave what the rail draws */
  function payInto(rail){
    return PAY.filter(function(a){
      if(a.maintenance||!a[rail]) return false;
      return rail==='qr'?!!rowsOf(a.key):rail==='transfer'?!!numOf(a.key):rail==='jompay'?!!jomOf(a.key):false;
    });
  }
  function jomOn(){ return payInto('jompay').length>0; }
  /* a way is shown while some account gives what it draws; with nothing answered at all every way stands and the sheet says so (item: hide, never apologise per way) */
  function wayOn(rail){ return !Object.keys(PAYX).length||payInto(rail).length>0; }
  /* label: a key, worded as the sheet draws */
  /* V2: the invoice is fixed as the sheet opens, as its figure is, so a poll landing while they pay moves neither */
  function acctCtx(){ var L=nowOf(); return {kind:'acct', fig:invTotal(L), label:'pay.now', lines:L, note:function(){ return null; }}; }
  function orderCtx(id){
    var o=oFind(id);
    return {kind:'order', id:id, fig:o?oToPay(o):0, label:'pay.still', note:function(){
      return setW(el('span'),movedAll(o)?'pn.orderedWithYou':'pn.ordered',{mark:markHtml(o.product,20),
        u:function(L){ return esch(unitsOf(o.qty,oUnit(o),L)); }, d:Dd(oDay,o.at)}); }};
  }
  /* WHERE THEY LAST SENT TO: the newest of their own claims, on an order or on the account, that waits or was received; never one he has not found, never a line he entered, never
     cash. Only the way and the account's key; the sheet applies it once the Worker's answer says that account can be drawn on that way */
  function payLast(){
    var all=claims.map(function(c){ return c&&{at:c.at, m:c.method, a:c.account, s:c.state, by:c.by}; });
    orders.forEach(function(o){ (o.payments||[]).forEach(function(p){ if(p) all.push({at:p.at, m:p.method, a:p.account, s:p.claim, by:p.by}); }); });
    all=all.filter(function(x){ return x&&!x.by&&(x.s==='waiting'||x.s==='received')&&['transfer','qr','jompay'].indexOf(x.m)>=0&&!!acct(x.a); })
      .sort(function(p,q){ return String(q.at||'').localeCompare(String(p.at||'')); });
    return all.length?{rail:all[0].m, acct:all[0].a}:null;
  }
  /* from: the Pay that opened it, and key: its data-back, to find it again if a redraw replaces it while the sheet is open (focusBack) */
  function openPay(ctx,from,key){
    if(!paySh||view||!(ctx.fig>0.004)) return;
    /* S6 fix: Transfer is the way chosen as it opens, as the mockup draws it, until the last used is applied (drawPay). ask: the questions of the short sheet they have opened */
    PS={ctx:ctx, part:false, amt:'', rail:'transfer', acct:'', last:payLast(), used:null, ask:{}, said:'', step:'pay', away:null, busy:false, what:false, from:from||null, back:key||''};
    bkOpen('pay',closePay);
    payNumLoad();
    sheetUp(paySh); behind(); drawPay();
    try{ paySh.focus(); }catch(e){}
    /* an answer that is slow to come holds nobody: after four seconds the whole sheet stands, as it does with no history */
    var ps=PS; if(ps.last) setTimeout(function(){ if(PS===ps&&ps.last&&ps.step==='pay'){ ps.last=null; drawPay(); } },4000);
  }
  /* ---- THE CODE, DRAWN HERE. One rect a run of dark modules, as engine/qr.mjs's qrRectSvg draws them (a stroked path
     does not scan), in the QR panel's ink on its white. It stands as a PNG picture of its own (a data: image, which their phone can
     press and hold to save, and which Save the code offers through the share sheet or as a download), and as the same rects
     where a browser has no canvas. The quiet zone is four modules. ---- */
  var CODE_PX=8;
  function codeInk(){
    return {dark:'#000', light:'#fff'};
  }
  function codeCanvas(rows){
    var n=rows.length, q=4, c=document.createElement('canvas'), x=null, ink=codeInk();
    try{ x=c.getContext?c.getContext('2d'):null; }catch(e){ x=null; }
    if(!x) return null;
    c.width=c.height=(n+q*2)*CODE_PX;
    x.fillStyle=ink.light; x.fillRect(0,0,c.width,c.height); x.fillStyle=ink.dark;
    for(var r=0;r<n;r++) for(var k=0;k<n;){
      if(rows[r].charAt(k)!=='1'){ k++; continue; }
      var w=1; while(k+w<n&&rows[r].charAt(k+w)==='1') w++;
      x.fillRect((k+q)*CODE_PX,(r+q)*CODE_PX,w*CODE_PX,CODE_PX); k+=w;
    }
    return c;
  }
  function codeSvg(rows,label){
    var NS='http://www.w3.org/2000/svg', n=rows.length, q=4, span=n+q*2, svg=document.createElementNS(NS,'svg'), bg=document.createElementNS(NS,'rect'), g=document.createElementNS(NS,'g');
    svg.setAttribute('viewBox','0 0 '+span+' '+span); svg.setAttribute('role','img'); svg.setAttribute('aria-label',label);
    bg.setAttribute('width',span); bg.setAttribute('height',span); bg.setAttribute('fill','#fff'); svg.appendChild(bg);
    g.setAttribute('fill','#000');
    for(var r=0;r<n;r++) for(var k=0;k<n;){
      if(rows[r].charAt(k)!=='1'){ k++; continue; }
      var w=1; while(k+w<n&&rows[r].charAt(k+w)==='1') w++;
      var re=document.createElementNS(NS,'rect'); re.setAttribute('x',k+q); re.setAttribute('y',r+q); re.setAttribute('width',w); re.setAttribute('height',1); g.appendChild(re); k+=w;
    }
    svg.appendChild(g);
    return svg;
  }
  function codePanel(a,rows){
    /* the system's code frame holds the code and never draws, rounds or covers it; the page draws the symbol, as before */
    var box=el('figure','amb-codeframe paycode'), cv=el('div','amb-codeframe__field'), c=codeCanvas(rows), url='', cap=el('figcaption','amb-codeframe__caption'), alt=tw('pay.codeAlt',{a:a.name});
    codePrep(a.key,c);
    try{ url=c?c.toDataURL('image/png'):''; }catch(e){ url=''; }
    if(/^data:image[/]png;base64,/.test(url)){ var im=el('img'); im.src=url; im.alt=alt; im.width=c.width; im.height=c.height; cv.appendChild(im); }
    else cv.appendChild(codeSvg(rows,alt));
    box.appendChild(cv);
    cap.appendChild(el('b','paycode__name',a.name)); cap.appendChild(document.createTextNode(' ')); cap.appendChild(el('span','paycode__how',METHOD_WORDS.qr));
    box.appendChild(cap);
    return box;
  }
  /* THE FILE IS READY BEFORE THE TAP: a phone lets navigator.share run only inside the gesture, so the PNG and its File are made as the code is
     drawn and the tap calls share with nothing awaited before it. */
  function codePrep(key,c){
    if(!PS) return;
    PS.codeFor=key; PS.codeFile=null;
    if(!c) return;
    try{ c.toBlob(function(b){
      if(!b||!PS||PS.codeFor!==key) return;
      try{ PS.codeFile=new File([b],'pay-code.png',{type:'image/png'}); }catch(e){ PS.codeFile=null; }
    },'image/png'); }catch(e){ PS.codeFile=null; }
  }
  /* Save the code: the picture through the share sheet where the phone takes files, else a download (also where a share is refused); either is leaving for the
     bank's app, so it marks the visit as Copy does. A share they close is nothing saved and nothing marked. No picture to offer says so in a line. */
  function codeSave(say){
    var f=PS&&PS.codeFile;
    function line(t){ if(!PS) return; PS.said=t; say.textContent=t; say.hidden=false; }
    if(!f){ line(tw('pay.codeFail')); return; }
    function done(){ if(!PS) return; if(payAmt()) payAway(payAmt()); line(tw('pay.codeSaved')); }
    function download(){
      var u=URL.createObjectURL(f), l=document.createElement('a'); l.href=u; l.download='pay-code.png'; document.body.appendChild(l); l.click(); l.remove();
      setTimeout(function(){ URL.revokeObjectURL(u); },4000); done();
    }
    try{
      if(navigator.canShare&&navigator.canShare({files:[f]})){
        navigator.share({files:[f]}).then(done,function(e){ if(e&&e.name==='AbortError') return; download(); });
        return;
      }
    }catch(e){ /* a share that throws falls to the download */ }
    download();
  }
  /* quiet (=== true) when the page is leaving it (a lock, another account): focus has nowhere to go back to */
  function closePay(quiet){
    if(!paySh||paySh.hidden) return;
    var ps=PS; sheetDown(paySh); behind(); PS=null; payqDrop(); bkDrop('pay');
    if(quiet!==true&&ps) focusBack(ps.from,ps.back?backFind(ps.back):null);
  }
  /* ---- F13: A SLIP, SEALED ON THIS PHONE. On Did you send, a picture of the payment may go with the claim,
     one a claim: re-encoded here to 1,600 px JPEG under SLIP_BYTES, then sealed to the public half of his slip key
     (GET /slip/key) before it leaves, so only ciphertext reaches the site (rule 2) and only his vault opens it. The
     protocol is the laptop's slipSeal (tools/seed-vault.mjs) and the desk's slipOpen. This page cannot open it again:
     the claim says Slip sent, and no longer kept after its SLIP_DAYS. No key filed, no slip is offered. ---- */
  var SLIPKEY, SLIP_PX=1600, SLIP_BYTES=1500000, SLIP_DAYS=30;
  function slipKeyLoad(){
    if(SLIPKEY!==undefined||ro()) return;
    SLIPKEY=null;   /* asked once a visit */
    (act?actKey():api('/slip/key')).then(function(r){ var k=r.body&&r.body.ok&&r.body.key; if(!k) return; SLIPKEY=k; if(PS&&PS.step==='check') drawPay(); if(osh&&(draft.step==='form'||draft.step==='spot')) sheetDraw(); picKeyCame(); });
  }
  /* Place asks again when the visit's one ask brought no key (api answers a failure, it never throws) */
  async function slipKeyNow(){ if(ro()) return; var r=act?await actKey():await api('/slip/key'), k=r.body&&r.body.ok&&r.body.key; if(k) SLIPKEY=k; }
  async function slipSeal(pub,bytes,info){
    var S=crypto.subtle, E={name:'ECDH',namedCurve:'P-256'}, iv=crypto.getRandomValues(new Uint8Array(12));
    var eph=await S.generateKey(E,false,['deriveBits']);
    var pk=await S.importKey('jwk',{kty:pub.kty,crv:pub.crv,x:pub.x,y:pub.y},E,false,[]);
    var hk=await S.importKey('raw',await S.deriveBits({name:'ECDH',public:pk},eph.privateKey,256),'HKDF',false,['deriveKey']);
    var key=await S.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:new TextEncoder().encode(info||'salt-slip v1')},hk,{name:'AES-GCM',length:256},false,['encrypt']);
    return {v:1, epk:b64e(await S.exportKey('raw',eph.publicKey)), iv:b64e(iv), ct:b64e(await S.encrypt({name:'AES-GCM',iv:iv},key,bytes))};
  }
  function slipRead(f,how){ return new Promise(function(ok,no){ var rd=new FileReader(); rd.onload=function(){ ok(rd.result); }; rd.onerror=no; rd[how](f); }); }
  function slipImage(url){ return new Promise(function(ok,no){ var im=new Image(); im.onload=function(){ ok(im); }; im.onerror=no; im.src=url; }); }
  function slipJpeg(c,q){ return new Promise(function(ok){ c.toBlob(ok,'image/jpeg',q); }); }
  /* ---- CHAT STEP 3: A PHOTO TO US, SEALED ON THIS PHONE. A conversation's box offers
     Add a photo while his slip key is filed: the picture is re-encoded here as a slip is (SLIP_PX, SLIP_BYTES), sealed to that key under the
     info "salt-photo v1", so it never opens as a slip, and stands ready in the box's reply line, small, with a circle that takes it away. Send
     sends it as a line of its own, quoting nothing (a reply chosen before is let go as it is added); words in the box go after it as the next
     line. This page cannot open what it sealed: its own photo is drawn from a small copy kept for this visit (a data: picture, since its
     policy allows no blob:), found by the id the site gives the line (the first 16 bytes of the ciphertext's SHA-256, in hex), and says
     Photo sent once that copy is gone. Never on his read-only view. ---- */
  var PIC_VIEW=720;
  /* chat step 5 (his pick "One line, as an album"): up to PICS_MAX chosen at once go as one line; each is re-encoded smaller (ALBUM_PX,
     ALBUM_BYTES), so ten fit one line's body (stmt/photo.js ALBUM_PIC_MAX) */
  var PICS_MAX=10, ALBUM_PX=1280, ALBUM_BYTES=800000;
  async function picIdOf(ct){ var h=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ct))), s=''; for(var i=0;i<16;i++) s+=(h[i]<16?'0':'')+h[i].toString(16); return s; }
  /* the picture chosen, sealed: {sealed, id, url, w, h}, or {said} with why it cannot go */
  async function picMake(file,small){
    if(!file||file.type&&String(file.type).indexOf('image/')!==0) return {said:tw('msg.picNotPic')};
    var px=small?ALBUM_PX:SLIP_PX, most=small?ALBUM_BYTES:SLIP_BYTES;   /* chat step 5: a photo of an album, smaller */
    try{
      var im=await slipImage(await slipRead(file,'readAsDataURL')), w=im.naturalWidth||im.width, h=im.naturalHeight||im.height,
          k=Math.min(1,px/Math.max(w,h,1)), c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(w*k)); c.height=Math.max(1,Math.round(h*k));
      c.getContext('2d').drawImage(im,0,0,c.width,c.height);
      var b=null, qs=[0.8,0.6,0.45];
      for(var i=0;i<qs.length&&!(b&&b.size<=most);i++) b=await slipJpeg(c,qs[i]);
      if(!b) return {said:tw('msg.picNotPic')};
      if(b.size>most) return {said:tw('msg.picBig')};
      var v=document.createElement('canvas'), vk=Math.min(1,PIC_VIEW/Math.max(c.width,c.height));
      v.width=Math.max(1,Math.round(c.width*vk)); v.height=Math.max(1,Math.round(c.height*vk));
      v.getContext('2d').drawImage(c,0,0,v.width,v.height);
      c.width=c.height=0;   /* each picture let go before the next of an album is drawn */
      var sealed=await slipSeal(SLIPKEY,new Uint8Array(await slipRead(b,'readAsArrayBuffer')),'salt-photo v1'), url=v.toDataURL('image/jpeg',0.8), vw=v.width, vh=v.height;
      v.width=v.height=0;
      return {sealed:sealed, id:await picIdOf(sealed.ct), url:url, w:vw, h:vh};
    }catch(e){ return {said:tw('msg.picNotPic')}; }
  }
  function picReadyOf(conv){ return (draft.picReady||{})[conv]||null; }
  /* the small copy of a photo this page sent this visit, by the line's id */
  function picKept(id){ return id?(draft.pics||{})[id]||null:null; }
  function picKeep(p){ if(p&&p.album){ p.album.forEach(picKeep); return; } if(p&&p.file){ docKeep(p); return; } if(p&&p.voice){ voiceKeep(p); return; } if(p&&p.id) (draft.pics=draft.pics||{})[p.id]={url:p.url, w:p.w, h:p.h}; }   /* chat step 5: each of an album; a PDF as itself */
  function picRedraw(conv){ if(conv==='thread') thRefDraw(); else oSayDraw(conv); }
  /* a reply chosen, or a photo ready, gives way only once the new picture is sealed: one that cannot go leaves both as they were */
  /* chat step 5: several chosen at once are each made smaller and sealed, the first PICS_MAX, and stand ready as one album; one that cannot go leaves
     what was ready as it was */
  async function picPick(conv,files){
    var list=files&&typeof files.length==='number'?[].slice.call(files):files?[files]:[];
    var mine=ticket, pr=(draft.picReady=draft.picReady||{}), prev=pr[conv];
    if(!SLIPKEY||ro()||(prev&&prev.busy)||!list.length) return;
    var many=list.length>1, over=list.length>PICS_MAX; if(over) list=list.slice(0,PICS_MAX);
    var slot={busy:true}; pr[conv]=slot; lineSaid(conv,tw(many?'msg.picWorks':'msg.picWork')); picRedraw(conv);
    var got=[], said='';
    for(var i=0;i<list.length&&!said;i++){ var g=await picMake(list[i],many); if(g.said) said=g.said; else got.push(g); }
    if(mine!==ticket||draft.picReady!==pr||pr[conv]!==slot) return;
    if(said){ if(prev) pr[conv]=prev; else delete pr[conv]; lineSaid(conv,said); }
    else { if(conv==='thread') draft.thRe=null; else if(draft.oRe) delete draft.oRe[conv]; pr[conv]=many?picAlbum(got):got[0]; lineSaid(conv,over?tw('msg.picsTen',{n:PICS_MAX}):''); }
    picRedraw(conv);
  }
  /* an album ready: its photos, named by its first (so a line naming them is found as a photo's is), drawn by its first where one is asked */
  function picAlbum(list){ return {album:list, id:list[0].id, url:list[0].url, w:list[0].w, h:list[0].h}; }
  /* the words a photo or an album on its way says, and the body it goes in */
  function picT(p){ return p&&p.voice?tw('msg.voiceB'):p&&p.file?tw('msg.fileB'):p&&p.album?tw('msg.picsB',{n:p.album.length}):tw('msg.picB'); }
  function picBody(x){ return x.pic.voice?{voice:x.pic.sealed,rid:x.rid}:x.pic.file?{file:x.pic.sealed,rid:x.rid}:x.pic.album?{photos:x.pic.album.map(function(p){ return p.sealed; }),rid:x.rid}:{photo:x.pic.sealed,rid:x.rid}; }
  function picDrop(conv){ var dp=picReadyOf(conv); if(dp&&dp.voice&&vplay&&vplay.key===dp.id) voiceHush(); if(draft.picReady) delete draft.picReady[conv]; lineSaid(conv,''); picRedraw(conv); }
  /* a reply or an edit chosen lets a photo ready go, as a photo chosen lets a reply go: the box's line holds one of them */
  function picLetGo(conv){ if(draft.picReady&&draft.picReady[conv]){ delete draft.picReady[conv]; lineSaid(conv,''); } }
  /* a photo refused for anything but itself is ready again, unless another was chosen or an edit opened meanwhile */
  function picBack(conv,x,code){
    if(!x.pic||!(x.pic.sealed||x.pic.album)||code==='photoBad'||code==='photoBig'||code==='fileBad'||code==='fileBig'||code==='voiceBad'||code==='voiceBig'||picReadyOf(conv)) return false;
    if(conv==='thread'?draft.thEdit:(draft.oEdit||{})[conv]) return false;
    (draft.picReady=draft.picReady||{})[conv]=x.pic; return true;
  }
  /* the circle that adds one, straight before the field, and the phone's own picker beside the box, hidden */
  /* chat step 5 (files both ways): one circle that attaches (Ambient 0.7.72), its menu over the box of Photos and PDF, each opening the
     phone's own picker; ambient.js opens and shuts the menu, and a row's tap opens its picker inside that tap */
  function picAdd(conv,f){
    var at=el('div','amb-menu-at'), b=el('button','amb-circle amb-compose__add'), m=el('div','amb-menu'), inp=el('input'), dn=el('input'), busy=!!(picReadyOf(conv)&&picReadyOf(conv).busy), mid='oattach-'+conv;
    b.type='button'; b.setAttribute('aria-label',tw('msg.attach')); b.setAttribute('data-pic-add',conv); b.setAttribute('aria-expanded','false'); b.setAttribute('aria-controls',mid); b.appendChild(ambIcon('plus')); b.disabled=busy;
    m.id=mid; m.hidden=true;
    var rp=menuRowOf('image',tw('msg.attachPhotos')), rd=menuRowOf('doc',tw('msg.attachPdf')); rp.setAttribute('data-attach','pic'); rd.setAttribute('data-attach','doc');
    inp.type='file'; inp.accept='image/*'; inp.multiple=true; inp.hidden=true; inp.setAttribute('data-pic-file',conv);
    dn.type='file'; dn.accept='application/pdf,.pdf'; dn.hidden=true; dn.setAttribute('data-doc-file',conv);
    rp.addEventListener('click',function(){ inp.value=''; inp.click(); });
    rd.addEventListener('click',function(){ dn.value=''; dn.click(); });
    inp.addEventListener('change',function(){ picPick(conv,inp.files); });
    dn.addEventListener('change',function(){ docPick(conv,dn.files&&dn.files[0]); });
    m.appendChild(rp); m.appendChild(rd); at.appendChild(b); at.appendChild(m);
    f.insertBefore(at,f.field); f.appendChild(inp); f.appendChild(dn);
  }
  /* the photo ready, first in the box's reply line, with the circle that takes it away */
  function picRefOf(p,drop){
    var r=el('p','amb-compose__ref'), t=el('span','amb-compose__ref-text'), x=el('button','amb-circle');
    r.appendChild(picReadyPics(p)); picReadyWords(t,p); r.appendChild(t);
    x.type='button'; x.setAttribute('aria-label',tw(p.voice?'msg.voiceDrop':p.file?'msg.fileDrop':p.album?'msg.picsDrop':'msg.picDrop')); x.appendChild(ambIcon('close')); x.addEventListener('click',drop); r.appendChild(x);
    return r;
  }
  /* chat step 5: what stands first in the reply line, the photo ready or an album's row of them (Ambient 0.7.70), and the words beside it */
  function picReadyPics(p){
    if(p.file) return ambIcon('doc','amb-compose__ref-file');   /* chat step 5: a PDF ready, its tile (Ambient 0.7.72) */
    if(p.voice) return voiceReadyPlay(p);   /* chat step 5: a voice note ready, its own play circle (Ambient 0.7.73) */
    if(!p.album){ var im=el('img','amb-compose__ref-pic'); im.src=p.url; im.alt=''; im.width=p.w; im.height=p.h; return im; }
    var g=el('span','amb-compose__ref-pics'), n=p.album.length;
    p.album.forEach(function(c,i){ var im=el('img','amb-compose__ref-pic'); im.src=c.url; im.alt=tw('msg.picsOf',{i:i+1,n:n}); im.width=c.w; im.height=c.h; g.appendChild(im); });
    return g;
  }
  function picReadyWords(t,p){ t.textContent=''; if(p&&p.voice){ t.appendChild(el('b',null,tw('msg.voiceLenB',{l:voiceLen(p.sec)}))); t.appendChild(document.createTextNode(' '+tw('msg.voiceReady'))); return; } if(p&&p.file){ t.appendChild(el('b',null,p.name)); t.appendChild(document.createTextNode(' '+tw('msg.fileReady'))); return; } t.appendChild(el('b',null,picT(p))); t.appendChild(document.createTextNode(' '+tw(p&&p.album?'msg.picsReady':'msg.picReady'))); }
  /* a photo line's words: the picture where this page holds its copy, else Photo sent, its glyph and the words */
  function picWords(t,p,at){
    if(p&&p.file){ docWords(t,p); return; }   /* chat step 5: a PDF, theirs or ours */
    if(p&&p.album){ picAlbumWords(t,p,at); return; }   /* chat step 5: an album, theirs or ours */
    if(p&&p.his){ picHisWords(t,p,at); return; }   /* chat step 4: a photo of ours */
    if(p&&p.url){ var im=el('img','amb-msg__pic'); im.src=p.url; im.alt=tw('msg.picYou',{t:Dd(clock,at)}); if(p.w&&p.h){ im.width=p.w; im.height=p.h; } t.appendChild(im); return; }
    var n=el('span','amb-msg__pic amb-msg__pic--none'); n.appendChild(ambIcon('image')); n.appendChild(document.createTextNode(tw('msg.picSent'))); t.appendChild(n);
  }
  /* a landed line's photo, where it is one: this page's copy, or null for Photo sent */
  function picLn(ln,m){
    if(m&&typeof m.pic==='string'&&typeof m.aud==='number') ln.pic=voiceLn(m);   /* chat step 5: a voice line */
    else if(m&&typeof m.pic==='string'&&typeof m.doc==='number') ln.pic=docLn(m);   /* chat step 5: a PDF line */
    else if(m&&typeof m.pic==='string') ln.pic=m.by==='desk'?picHis(m,ln.conv):picKept(m.pic);
    /* chat step 5: an album's photos, each this page's copy or ours opened here, in their order */
    else if(m&&Array.isArray(m.pics)){ var grp={n:0}; ln.pic={album:m.pics.map(function(id){ return m.by==='desk'?picHis({pic:id, at:m.at},ln.conv,grp):picKept(id); }), his:m.by==='desk'}; }
    return ln;
  }
  /* ---- CHAT STEP 5 (his pick "One line, as an album"): SEVERAL PHOTOS AT ONCE ARE ONE LINE, drawn as Ambient 0.7.70's album: a grid
     of the photos this page can show, each saying whose, which and when, and in a photo's place a cell with its glyph and a word of its own. Where
     it can show none, the line says so in the photo's own none form. View opens every one it can show large, one under another. ---- */
  function picCellOpen(c){ return !!c&&!!c.url&&(!c.his||c.s==='open'); }
  function picAlbumWords(t,p,at){
    var cells=p.album, n=cells.length;
    if(!cells.some(picCellOpen)){
      var z=el('span','amb-msg__pic amb-msg__pic--none'), ss=cells.map(function(c){ return c?c.s:''; }), k=!p.his?'msg.picsSent'
        :ss.indexOf('opening')>=0?'msg.picsOpening':ss.every(function(x){ return x==='other'; })?'msg.picsOther':ss.indexOf('us')>=0?'msg.picsFromUs'
        :ss.every(function(x){ return x==='gone'; })?'msg.picsGone':'msg.picsBad';
      z.appendChild(ambIcon(k==='msg.picsOpening'||k==='msg.picsOther'?'lock':'image')); z.appendChild(document.createTextNode(tw(k,{n:n}))); t.appendChild(z); return;
    }
    var g=el('span','amb-msg__pics');
    cells.forEach(function(c,i){
      if(picCellOpen(c)){ var im=el('img','amb-msg__pic'); im.src=c.url; im.alt=tw(p.his?'msg.picsUs':'msg.picsYou',{i:i+1,n:n,t:Dd(clock,at)}); if(c.w&&c.h){ im.width=c.w; im.height=c.h; } g.appendChild(im); return; }
      var s=p.his&&c?c.s:'', z=el('span','amb-msg__pic amb-msg__pic--none');
      z.appendChild(ambIcon(s==='opening'||s==='other'?'lock':'image')); z.appendChild(el('span','amb-vh',tw('msg.picsOf',{i:i+1,n:n})+', '));
      z.appendChild(document.createTextNode(tw(!p.his?'msg.cellSent':{opening:'msg.cellOpening', other:'msg.cellOther', gone:'msg.cellGone'}[s]||'msg.cellBad'))); g.appendChild(z);
    });
    t.appendChild(g);
  }
  /* an album's acts beside Reply: View once any of it is drawn; ours, Open again where some could not be opened or is not there yet */
  function picAlbumActs(ln){
    var p=ln.pic, out=[]; if(!p||!p.album) return out;
    if(p.album.some(picCellOpen)) out.push(['view','msg.picView',function(b){ picSheetAll(p,ln.m.at,b); }]);
    var again=p.his?p.album.filter(function(c){ return c&&(c.s==='bad'||(c.s==='gone'&&Date.now()-Date.parse(ln.m.at)<30*86400000)); }):[];
    if(again.length) out.push(['again','msg.picAgain',function(){ again.forEach(function(c){ if(draft.hisPics) delete draft.hisPics[c.id]; if(draft.picTries) delete draft.picTries[c.id]; }); hisPicDraw(ln.conv); }]);
    return out;
  }
  /* his key came after a box was drawn: the boxes on screen offer the photo */
  function picKeyCame(){ thPicDraw(); if(typeof pOrder!=='undefined'&&pOrder) [].forEach.call(pOrder.querySelectorAll('.oscreen[data-order]'),function(s){ oSayDraw(s.getAttribute('data-order')); }); }
  /* ---- CHAT STEP 4: A PHOTO FROM US, OPENED ON THIS PHONE ALONE. Signed in (never
     on his view, Order as them or a practice account) this phone makes its own key for photos once, an ECDH P-256 pair whose private half
     cannot leave the browser, kept in IndexedDB under the account's code (PK_DB), and files the public half with the site (POST /photo/key),
     again each PK_DAYS so the site keeps it. A photo of ours is sealed on our side once and its key wrapped for each phone that filed one and
     for us (stmt/photo.js, "salt-photo-out v1"): this phone reads it (GET /pics/<id>), opens its own wrap and draws the picture from a data:
     copy held for this visit. A phone first used after the photo was sent says so; one not yet in the store a moment after its line came is
     asked again, a few times, then said to be gone. View opens it large in a sheet of its own. ---- */
  var PK_DB='salt-photo-keys', PK_DAYS=7, PIC_WAIT=[2000,5000,10000,20000,40000], PIC_FRESH=5*60*1000, picSh=null;
  function pkDb(){ return new Promise(function(ok,no){ var q=indexedDB.open(PK_DB,1); q.onupgradeneeded=function(){ q.result.createObjectStore('keys'); }; q.onsuccess=function(){ ok(q.result); }; q.onerror=function(){ no(q.error); }; q.onblocked=function(){ no(new Error('blocked')); }; }); }
  function pkDo(mode,fn){ return pkDb().then(function(db){ return new Promise(function(ok,no){ var tx=db.transaction('keys',mode), q=fn(tx.objectStore('keys')); tx.oncomplete=function(){ db.close(); ok(q.result); }; tx.onerror=tx.onabort=function(){ db.close(); no(tx.error); }; }); }); }
  async function pkRead(u){ try{ var r=await pkDo('readonly',function(s){ return s.get(u); }); return r&&r.priv&&(/^[0-9a-f]{32}$/).test(String(r.kid))?r:null; }catch(e){ return null; } }
  function pkPut(u,r){ return pkDo('readwrite',function(s){ return s.put(r,u); }); }
  function pkBytes(s){ var b=atob(String(s).replace(/-/g,'+').replace(/_/g,'/')+'='), a=new Uint8Array(b.length); for(var i=0;i<b.length;i++) a[i]=b.charCodeAt(i); return a; }
  /* the key's id, as the site works it out: the first 16 bytes of the SHA-256 of its 65-byte point, in hex */
  async function pkKid(x,y){ var raw=new Uint8Array(65); raw[0]=4; raw.set(pkBytes(x),1); raw.set(pkBytes(y),33); var h=new Uint8Array(await crypto.subtle.digest('SHA-256',raw)), out=''; Array.prototype.slice.call(h,0,16).forEach(function(b){ out+=(b<16?'0':'')+b.toString(16); }); return out; }
  function pkMay(){ return !!session&&!view&&TESTS.indexOf(user)<0&&typeof indexedDB!=='undefined'&&!!(window.crypto&&crypto.subtle); }
  /* this phone's key, made once an account and filed again each PK_DAYS; a refusal leaves the filing to the next open */
  async function pkFile(){
    if(!pkMay()||draft.pkBusy) return;
    var mine=ticket, u=user, d=draft; d.pkBusy=true;
    try{
      var r=await pkRead(u);
      if(!r){
        var kp=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveBits']), j=await crypto.subtle.exportKey('jwk',kp.publicKey);
        r={priv:kp.privateKey, x:j.x, y:j.y, kid:await pkKid(j.x,j.y), filed:0};
        await pkPut(u,r);
      }
      if(mine!==ticket||Date.now()-(+r.filed||0)<PK_DAYS*86400000) return;
      var a=await api('/photo/key',{key:{kty:'EC',crv:'P-256',x:r.x,y:r.y}});
      if(mine===ticket&&a.body&&a.body.ok&&a.body.kid===r.kid){ r.filed=Date.now(); await pkPut(u,r); }
    }catch(e){ /* no key kept: a photo of ours says it went to another phone, and the next open tries again */ }
    finally{ d.pkBusy=false; }
  }
  /* a photo of ours on a landed line: what this visit holds of it, opened the first time it is drawn (his view opens none) */
  /* a photo's state is no part of the messages' own signature, so their sheet is drawn again whatever it holds */
  function hisPicDraw(conv){ if(conv==='thread') thLines(true); else oPart(conv,'thread'); }
  function picHis(m,conv,grp){
    if(view) return {his:true, s:'us'};
    var id=m.pic, hp=(draft.hisPics=draft.hisPics||{});
    if(!hp[id]) picHisOpen(id,conv,m.at,grp);
    var p=hp[id];
    return {his:true, s:p.s, url:p.url, w:p.w, h:p.h, id:id};
  }
  async function picHisOpen(id,conv,at,grp){
    var d=draft, hp=d.hisPics, mine=ticket, slot={s:'opening'}, tm=(d.picTries=d.picTries||{}), tries=tm[id]||0;
    hp[id]=slot; tm[id]=tries+1;
    /* an album's photos open together and draw once, when the last has opened */
    var put=function(v){ if(mine===ticket&&d===draft&&hp[id]===slot){ hp[id]=v; if(!grp) hisPicDraw(conv); } };
    if(grp) grp.n++;
    await 0;   /* never drawn again inside the draw that asked */
    try{
      var r=pkMay()?await pkRead(user):null;
      if(!r){ put({s:'other'}); return; }
      var a=await api('/pics/'+encodeURIComponent(id));
      if(!(a.body&&a.body.ok)){
        /* a line that came a moment ago may name a photo not yet in the store: asked again a few times before it is said to be gone */
        if(a.status===404&&Date.now()-Date.parse(at)<PIC_FRESH&&tries<PIC_WAIT.length){ setTimeout(function(){ if(mine===ticket&&d===draft&&hp[id]===slot){ delete hp[id]; hisPicDraw(conv); } },PIC_WAIT[tries]); return; }
        put({s:a.status===404?'gone':'bad'}); return;
      }
      var pt=await hisOpen(r,a.body.photo);
      if(!pt){ put({s:'other'}); return; }
      var url='data:image/jpeg;base64,'+b64e(pt), im=await slipImage(url);
      put({s:'open', url:url, w:im.naturalWidth||0, h:im.naturalHeight||0});
    }catch(e){ put({s:'bad'}); }
    finally{ if(grp&&!--grp.n&&mine===ticket&&d===draft) hisPicDraw(conv); }
  }
  /* what one of ours sealed to this phone (stmt/photo.js v2) opens to with this phone's own key: its bytes, or null where it carries no wrap for
     this phone (a photo and a PDF alike, chat step 5) */
  async function hisOpen(r,s){
    var w=s&&s.v===2&&Array.isArray(s.to)?s.to.filter(function(e){ return !!e&&e.kid===r.kid; })[0]:null;
    if(!w) return null;
    var S=crypto.subtle, E={name:'ECDH',namedCurve:'P-256'};
    var hk=await S.importKey('raw',await S.deriveBits({name:'ECDH',public:await S.importKey('raw',b64d(w.epk),E,false,[])},r.priv,256),'HKDF',false,['deriveKey']);
    var wk=await S.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:new TextEncoder().encode('salt-photo-out v1')},hk,{name:'AES-GCM',length:256},false,['decrypt']);
    var ck=await S.importKey('raw',await S.decrypt({name:'AES-GCM',iv:b64d(w.iv)},wk,b64d(w.wk)),{name:'AES-GCM'},false,['decrypt']);
    return await S.decrypt({name:'AES-GCM',iv:b64d(s.iv)},ck,b64d(s.ct));
  }
  /* its words: the picture once open, else its glyph (the lock while it is sealed to a phone) and what stands in for it */
  function picHisWords(t,p,at){
    if(p.s==='open'&&p.url){ var im=el('img','amb-msg__pic'); im.src=p.url; im.alt=tw('msg.picUs',{t:Dd(clock,at)}); if(p.w&&p.h){ im.width=p.w; im.height=p.h; } t.appendChild(im); return; }
    var n=el('span','amb-msg__pic amb-msg__pic--none'); n.appendChild(ambIcon(p.s==='opening'||p.s==='other'?'lock':'image'));
    n.appendChild(document.createTextNode(tw({opening:'msg.picOpening', other:'msg.picOther', gone:'msg.picGone', us:'msg.picFromUs'}[p.s]||'msg.picBad'))); t.appendChild(n);
  }
  /* what its line does beside Reply: View once it is open, Open again where it could not be or is not there */
  function picHisAct(ln){
    var p=ln.pic; if(!p||!p.his||p.file||p.voice) return null;
    if(p.s==='open') return ['view','msg.picView',function(b){ picSheet(p,ln.m.at,b); }];
    /* a photo gone may yet be filed (the store refused it, and his phone sends it again): Open again while its 30 days last */
    if(p.s==='bad'||(p.s==='gone'&&Date.now()-Date.parse(ln.m.at)<30*86400000)) return ['again','msg.picAgain',function(){ if(draft.hisPics) delete draft.hisPics[p.id]; if(draft.picTries) delete draft.picTries[p.id]; hisPicDraw(ln.conv); }];
    return null;
  }
  /* View: the photo large, in a sheet of its own over the chat; Close, Escape, the scrim or Back give the focus back to View */
  function picShut(quiet){
    var s=picSh; if(!s) return; picSh=null; bkDrop('pic');
    sheetDown(s.box); if(s.box.parentNode) s.box.parentNode.removeChild(s.box); behind();
    if(quiet!==true) focusBack(s.from,null);
  }
  function picSheet(p,at,from){
    picShut(true);
    var box=sheetNode('picSheet','picsheet','picT'), head=el('div','amb-sheet__head'), body=el('div','amb-sheet__body'), h=el('h2','amb-sheet__title',tw('msg.picFromUs')), x=el('button','amb-circle'), im=el('img','amb-sheet__pic');
    h.id='picT'; x.type='button'; x.setAttribute('aria-label',tw('msg.picShut')); x.appendChild(ambIcon('close')); x.addEventListener('click',function(){ picShut(); });
    im.src=p.url; im.alt=tw('msg.picUs',{t:Dd(clock,at)}); if(p.w&&p.h){ im.width=p.w; im.height=p.h; }
    head.appendChild(h); head.appendChild(x); body.appendChild(im); box.appendChild(head); box.appendChild(body);
    picSheetUp(box,from);
  }
  function picSheetUp(box,from){
    sheetShow(box,function(){ picShut(); });
    picSh={box:box, from:from};
    bkOpen('pic',function(){ picShut(); });
    behind();
    try{ box.focus({preventScroll:true}); }catch(e){}
  }
  /* chat step 5: View on an album, every photo of it drawn here large, one under another in their order (Ambient 0.7.70) */
  function picSheetAll(p,at,from){
    picShut(true);
    var n=p.album.length, box=sheetNode('picSheet','picsheet','picT'), head=el('div','amb-sheet__head'), body=el('div','amb-sheet__body'), h=el('h2','amb-sheet__title',p.his?tw('msg.picsFromUs',{n:n}):tw('msg.picsYours')), x=el('button','amb-circle');
    h.id='picT'; x.type='button'; x.setAttribute('aria-label',tw('msg.picsShut')); x.appendChild(ambIcon('close')); x.addEventListener('click',function(){ picShut(); });
    p.album.forEach(function(c,i){ if(!picCellOpen(c)) return; var im=el('img','amb-sheet__pic'); im.src=c.url; im.alt=tw(p.his?'msg.picsUs':'msg.picsYou',{i:i+1,n:n,t:Dd(clock,at)}); if(c.w&&c.h){ im.width=c.w; im.height=c.h; } body.appendChild(im); });
    head.appendChild(h); head.appendChild(x); box.appendChild(head); box.appendChild(body);
    picSheetUp(box,from);
  }
  async function slipPick(file){
    var ps=PS; if(!ps||!SLIPKEY||ps.slipBusy) return;
    if(!file||file.type&&String(file.type).indexOf('image/')!==0){ ps.slipSaid=tw('pay.slipNotPic'); drawPay(); return; }
    ps.slip=null; ps.slipBusy=true; ps.slipSaid=''; drawPay();
    var got=null, said='';
    try{
      var im=await slipImage(await slipRead(file,'readAsDataURL')), w=im.naturalWidth||im.width, h=im.naturalHeight||im.height,
          k=Math.min(1,SLIP_PX/Math.max(w,h,1)), c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(w*k)); c.height=Math.max(1,Math.round(h*k));
      c.getContext('2d').drawImage(im,0,0,c.width,c.height);
      var b=null, qs=[0.8,0.6,0.45];
      for(var i=0;i<qs.length&&!(b&&b.size<=SLIP_BYTES);i++) b=await slipJpeg(c,qs[i]);
      if(!b) said=tw('pay.slipNotPic');
      else if(b.size>SLIP_BYTES) said=tw('pay.slipBig');
      else {
        var t=document.createElement('canvas'), tk=Math.min(1,88/Math.max(c.width,c.height));
        t.width=Math.max(1,Math.round(c.width*tk)); t.height=Math.max(1,Math.round(c.height*tk)); t.className='slipthumb'; t.setAttribute('aria-hidden','true');
        t.getContext('2d').drawImage(c,0,0,t.width,t.height);
        got={sealed:await slipSeal(SLIPKEY,new Uint8Array(await slipRead(b,'readAsArrayBuffer'))), thumb:t};
      }
    }catch(e){ got=null; said=tw('pay.slipNotPic'); }
    if(PS!==ps) return;
    ps.slipBusy=false; ps.slip=got; ps.slipSaid=said; drawPay();
  }
  /* the slip's place on Did you send: Attach a slip, or the picture attached and Remove */
  function slipBlock(){
    var box=el('div','payslip');
    if(PS.slip){
      box.appendChild(PS.slip.thumb);
      box.appendChild(el('span','amb-muted',tw('pay.slipReady')));
      var drop=el('button','amb-pill amb-pill--quiet amb-pill--sm',tw('pay.slipDrop')); drop.type='button';
      drop.addEventListener('click',function(){ PS.slip=null; PS.slipSaid=''; drawPay(); });
      box.appendChild(drop);
    } else {
      var inp=el('input'); inp.type='file'; inp.accept='image/*'; inp.hidden=true; inp.id='paySlipFile';
      inp.addEventListener('change',function(){ slipPick(inp.files&&inp.files[0]); });
      var add=el('button','amb-pill amb-pill--quiet amb-pill--sm',tw(PS.slipBusy?'pay.slipWork':'pay.slipAdd')); add.type='button'; add.id='paySlip'; add.disabled=!!PS.slipBusy;
      add.addEventListener('click',function(){ inp.click(); });
      box.appendChild(inp); box.appendChild(add);
      box.appendChild(el('p','amb-basis',tw('pay.slipWhy')));
    }
    if(PS.slipSaid) box.appendChild(statusLine(PS.slipSaid));
    return box;
  }
  if(paySh){
    document.getElementById('payX').addEventListener('click',closePay);
    sheetWire(paySh,function(){ closePay(); });
    document.addEventListener('keydown',function(ev){ if(ev.key==='Escape') closePay(); });
  }
  /* the figure being paid: all of it, or the part typed, never above all of it */
  function payAmt(){ if(!PS.part) return PS.ctx.fig; var v=parseFloat(PS.amt); return v>0&&v<=PS.ctx.fig+0.004?+v.toFixed(2):0; }
  function payTitle(){ document.getElementById('payT').textContent=tw('pay.payRm',{rm:rm(payAmt()||PS.ctx.fig)}); }
  var HOW=[{v:'transfer', label:'pay.transfer', g:'bank', only:function(){ return wayOn('transfer'); }},
    {v:'qr', label:'pay.scan', g:'qr', detail:'pay.scanDetail', only:function(){ return wayOn('qr'); }},
    {v:'jompay', label:'pay.jompay', g:'jompay', detail:'pay.jompayDetail', only:jomOn}];
  /* ---- S6 6.8: CASH WHEN IT ARRIVES, OFFERED ONLY WHERE THE RULE ALLOWS, AND SAYING WHY WHEN NOT. A third way on an
     order's sheet, never on To pay now's, whose goods they already have. Withheld while goods they hold are unpaid, this
     order's own included: the tile stays, dashed, with the reason in place of its line. Choosing it tells him how
     they will pay; the cash itself is his to record when he takes it, so the customer never declares it. V3: never on an
     order paid in advance, whose reason is said first, since paying at the door is not paying in advance. */
  /* every way leads with its glyph again, Ambient's option glyph, drawn in the ink. A code and a
     transfer are Ambient's own (qr, bank); JomPAY's receipt and cash's note are the page's own marks as filled shapes, their lines cut out
     (evenodd), so they hold no fill, stroke or colour of their own. Every way carries one, or the choice would break Ambient's rule. */
  var WAY_MARK={jompay:'M6.2 3.8H17.8V20.2L15.9 18.9L14 20.2L12 18.9L10 20.2L8.1 18.9L6.2 20.2ZM9 7.6V8.8H15V7.6ZM9 10.8V12H15V10.8ZM9 14V15.2H12.6V14Z',
    cash:'M3.6 7H20.4V17H3.6ZM12 9.4A2.6 2.6 0 1 0 12 14.6A2.6 2.6 0 1 0 12 9.4ZM6 11.4V12.6H7.6V11.4ZM16.4 11.4V12.6H18V11.4Z'};
  function wayGlyph(g){
    var NS='http://www.w3.org/2000/svg', s=document.createElementNS(NS,'svg');
    s.setAttribute('aria-hidden','true');
    if(WAY_MARK[g]){ s.setAttribute('class','amb-option__glyph'); s.setAttribute('viewBox','0 0 24 24'); var p=document.createElementNS(NS,'path'); p.setAttribute('d',WAY_MARK[g]); p.setAttribute('fill-rule','evenodd'); s.appendChild(p); }
    else { s.setAttribute('class','amb-icon amb-option__glyph'); var u=document.createElementNS(NS,'use'); u.setAttribute('href','#amb-'+(g==='qr'?'qr':'bank')); s.appendChild(u); }
    return s;
  }
  function cashWay(){
    var o=oFind(PS.ctx.id), d=o&&o.mode==='deliver', pre=!!(o&&o.prepay), st=!pre&&d&&o.status!=='ready'&&startNeed(o,START)>0, no=pre||st||heldUnpaid();
    return {v:'cod', label:d?'pay.cashArrives':'pay.cashCollect', g:'cash', off:no,
      detail:pre?'pay.cashPrepay':st?'pay.cashStart':no?'pay.cashOff':'pay.cashOn'};
  }
  function cashWord(){ var o=oFind(PS.ctx.id); return tw(o&&o.mode==='deliver'?'pay.cashGoArrives':'pay.cashGoCollect'); }
  async function cashSend(){
    if(!PS||PS.busy) return;
    var ps=PS, id=ps.ctx.id, mine=ticket;
    ps.busy=true; ps.said=''; drawPayFoot();
    var r=await api('/orders/'+encodeURIComponent(id)+'/method',{method:'cod', rid:ridFor(id+':method','cod')});
    if(mine!==ticket||PS!==ps) return;
    ps.busy=false;
    if(!(r.body&&r.body.ok)){ ps.said=wErr(r.body,'pay.notChosen'); drawPayFoot(); return; }
    ridDone(id+':method'); closePay();
    var o=oFind(id); if(o) tapSaid(o,'pay',tw(o.mode==='deliver'?'pay.cashSaidArrives':'pay.cashSaidCollect'));
    await loadOrders(); if(mine!==ticket) return;
    setHold(); drawOrder(); drawPayHead();
  }
  function drawPay(){
    if(PS.step==='check'){ drawPayCheck(); return; }
    var body=document.getElementById('payBody'), c=PS.ctx;
    /* the sheet is drawn afresh, so a radio chosen by the arrow keys, which holds focus as it redraws, is given it again (name and value) */
    var held=document.activeElement&&document.activeElement.type==='radio'&&body.contains(document.activeElement)?document.activeElement.name+'|'+document.activeElement.value:'',
        heldInto=document.activeElement&&document.activeElement.id==='payIntoSel';
    body.textContent=''; payTitle();
    if(c.kind==='order'&&PS.rail==='cod'&&readyDue(oFind(c.id))) PS.rail='transfer';
    /* the last used, applied once, before there is any question to answer, and only where the sheet can draw that account on that way */
    var waits=!!PS.last&&payNumAsked;
    if(PS.last&&!payNumAsked){
      var pl=Date.now()-payNumAt<PAY_FRESH_MS?PS.last:{}; PS.last=null;   /* an answer that did not come leaves them the whole sheet, never the account of an old one */
      if(payInto(pl.rail).some(function(x){ return x.key===pl.acct; })){ PS.rail=pl.rail; PS.acct=pl.acct; PS.used=pl; }
    }
    /* JomPAY is offered while some account gives its details; if they go while it is chosen, the way falls back to Transfer, and an account the sheet can no longer draw is not kept */
    if(PS.rail!=='cod'){
      var vis=['transfer','qr','jompay'].filter(function(x){ return x==='jompay'?jomOn():wayOn(x); });
      if(vis.length&&vis.indexOf(PS.rail)<0) PS.rail=vis[0];
    }
    if(PS.acct&&PS.rail!=='cod'&&!payInto(PS.rail).some(function(x){ return x.key===PS.acct; })) PS.acct='';
    var cash=PS.rail==='cod';
    /* the account that was applied can no longer be drawn, so there is nothing short to show and every question stands open */
    if(PS.used&&!payInto(PS.used.rail).some(function(x){ return x.key===PS.used.acct; })) PS.used=null;
    /* THE SHORT SHEET (his yes of 27 Dec 2026): where they last sent to is chosen, so its details lead, and the way, how much and the account are a row each that opens its question where it
       stands. While the accounts are being read it says so, rather than drawing the whole sheet and taking it away. Nothing below but the order of the parts differs */
    if(PS.used||waits){
      payForDraw(body,c);
      if(PS.used&&PS.ask.way) payWaysDraw(body,c);
      if(PS.used&&!cash) payIntoDraw(body,!PS.ask.acct&&!PS.ask.way&&!!PS.acct);
      payDetailsDraw(body,c,cash);
      if(PS.used&&!cash){ if(PS.ask.part||PS.part) payPartDraw(body,c); payMoreRows(body,c); }
      payWhatDraw(body,c); payLateDraw(body);
    } else {
      payForDraw(body,c); payWhatDraw(body,c);
      if(!cash) payPartDraw(body,c);
      payLateDraw(body); payWaysDraw(body,c);
      if(PS.rail&&!cash) payIntoDraw(body,false);
      payDetailsDraw(body,c,cash);
    }
    drawPayFoot();
    if(held){
      var again=[].filter.call(body.querySelectorAll('input[type=radio]'),function(x){ return x.name+'|'+x.value===held&&!x.disabled; })[0];
      try{ if(again) again.focus({preventScroll:true}); }catch(e){}
    }
    if(heldInto){ var si=document.getElementById('payIntoSel'); try{ if(si) si.focus({preventScroll:true}); }catch(e){} }
  }
  /* a question of the short sheet, opened: it is drawn where it stands and takes the focus */
  function payAskOpen(k,sel){ if(!PS) return; PS.ask[k]=true; if(k==='part') PS.part=true; drawPay(); var n=document.getElementById('payBody').querySelector(sel); try{ if(n) n.focus(); }catch(e){} }
  function payRow(id,name,value,go){
    var li=el('li'), r=el(go?'button':'div','amb-setting'); r.id=id; if(go){ r.type='button'; r.addEventListener('click',go); }
    r.appendChild(el('span','amb-setting__name',name)); if(value) r.appendChild(el('span','amb-setting__value',value));
    if(go) r.appendChild(ambIcon('next','amb-icon--sm')); li.appendChild(r); return li;
  }
  function payRows(head,rows){ var g=el('div','amb-settings'), u=el('ul','amb-settings__list'); if(head) g.appendChild(el('h3','amb-settings__head',head)); rows.forEach(function(r){ u.appendChild(r); }); g.appendChild(u); return g; }
  /* what is still theirs to change: another way, naming only the ways offered now (cash that is not offered is there too, with its reason, and never named), and part of it */
  function payMoreRows(body,c){
    var rows=[], cw=c.kind==='order'&&!readyDue(oFind(c.id))?cashWay():null, W={transfer:'pay.byAcct', qr:'pay.byCode', jompay:'pay.jompay'};
    var ways=HOW.filter(function(w){ return w.v!==PS.rail&&payInto(w.v).length>0; }).map(function(w){ return tw(W[w.v]); }); if(cw&&!cw.off) ways.push(tw('pay.byCash'));
    if((ways.length||cw)&&!PS.ask.way) rows.push(payRow('payWayRow',tw('pay.other'),ways.length<2?ways[0]||'':tw('pay.orLast',{a:ways.slice(0,-1).join(', '), b:ways[ways.length-1]}),function(){ payAskOpen('way','input[name=payHow]:checked'); }));
    if(!PS.ask.part&&!PS.part) rows.push(payRow('payPartRow',tw('pay.partRow'),'',function(){ payAskOpen('part','#payAmt'); }));
    if(rows.length) body.appendChild(payRows('',rows));
  }
  function payForDraw(body,c){
    /* in the system's parts. A choice is its Options (a real radio each, a mark, its title and its line), the figure its Tile,
       All or Part its Segment, an amount its Field, the details its Plate (a row each, a tap on it copying it), the code its frame. */
    /* HIS ORDER (reversing Phase 7b's banks first): WHAT IS STILL TO PAY AND WHAT FOR, then how much of it they pay, then the way,
       then which of his accounts that way runs, as a drop-down, then that account's details. Each answer narrows the next question. */
    /* the sheet's title is the figure; what it is for stands under it in words, never the figure again */
    var pw=el('p','amb-basis payfor',tw(c.label)), pn=c.note(); if(pn){ pw.appendChild(document.createTextNode('. ')); pw.appendChild(typeof pn==='string'?document.createTextNode(pn):pn); } if(!pn&&(PS.used||PS.last)) pw.classList.add('amb-vh');   /* on the short sheet the title has said it, so it is kept for a reader alone */
    body.appendChild(pw);
  }
  function payWhatDraw(body,c){
    /* What this pays: the invoice's lines, shut, and as they left it across a redraw (the system's More; the lines are its rows) */
    if(c.lines){
      var wd=el('button','amb-more paywhat',tw('pay.what')); wd.type='button'; wd.id='payWhat'; wd.setAttribute('aria-expanded',PS.what?'true':'false');
      wd.addEventListener('click',function(){ if(!PS) return; PS.what=!PS.what; drawPay(); var again=document.getElementById('payWhat'); if(again) try{ again.focus({preventScroll:true}); }catch(e){} });
      body.appendChild(wd);
      var ib=invNode(c.lines,true); ib.id='payInv'; ib.hidden=!PS.what; body.appendChild(ib);
    }
  }
  function payPartDraw(body,c){
    var seg=el('div','amb-segment payseg'); seg.setAttribute('role','group');
    [[false,tw('pay.all')],[true,tw('pay.part')]].forEach(function(x){
      var b=el('button','amb-segment__opt',x[1]); b.type='button'; b.setAttribute('aria-pressed',PS.part===x[0]?'true':'false');
      b.addEventListener('click',function(){ PS.part=x[0]; drawPay(); var f=document.getElementById('payAmt'); if(f) try{ f.focus(); }catch(e){} });
      seg.appendChild(b);
    });
    body.appendChild(seg);
    if(PS.part){
      var row=el('label','amb-field payamt'), inp=el('input','amb-input amb-input--amount');
      row.appendChild(el('span','amb-field__label',tw('pay.amtAria')));
      inp.id='payAmt'; inp.type='number'; inp.min='0'; inp.step='0.01'; inp.inputMode='decimal';
      inp.value=PS.amt;
      inp.addEventListener('input',function(){ PS.amt=inp.value; payTitle(); drawPayFoot();
        var ar=document.getElementById('payAmtRow'); if(ar) ar.querySelector('.amb-plate__value').firstChild.nodeValue=rm(payAmt()||c.fig); });
      row.appendChild(inp); row.appendChild(el('span','amb-field__hint',tw('pay.upTo',{rm:rm(c.fig)}))); body.appendChild(row);
    }
  }
  /* V5c: the pay sheet says in full what paying late can cost */
  function payLateDraw(body){ var lf=lateFull(); if(lf){ var lp=el('p','amb-basis',lf); lp.id='lateFull'; body.appendChild(lp); } }
  function payWaysDraw(body,c){
    var fs=el('fieldset','amb-options payhow');
    fs.appendChild(el('legend','amb-field__label',tw('pay.how')));
    /* V2 (his C1): an order at Ready is due now, so its sheet offers no cash way, cash on handover chosen or not */
    HOW.filter(function(w){ return !w.only||w.only(); }).concat(c.kind==='order'&&!readyDue(oFind(c.id))?[cashWay()]:[]).forEach(function(w){
      var lab=el('label','amb-option'), r=el('input','amb-vh amb-option__input'), mk=el('span','amb-option__mark'), a=w.v==='transfer'&&PS.rail==='transfer'&&acct(PS.acct);
      r.type='radio'; r.name='payHow'; r.value=w.v; r.checked=PS.rail===w.v; r.disabled=!!w.off; mk.setAttribute('aria-hidden','true');
      r.addEventListener('change',function(){ PS.rail=w.v; if(!payInto(w.v).some(function(x){ return x.key===PS.acct; })) PS.acct=''; drawPay(); });
      lab.appendChild(r); lab.appendChild(mk); lab.appendChild(wayGlyph(w.g)); lab.appendChild(el('span','amb-option__title',tw(w.label)));
      lab.appendChild(el('span','amb-option__sub',w.detail?tw(w.detail):a?tw('pay.fromApp',{a:a.name}):tw('pay.fromAppAny')));
      fs.appendChild(lab);
    });
    body.appendChild(fs);
  }
  /* which of his accounts: the drop-down, or, on the short sheet while one is chosen and they have not asked to change it, that account on a row of its own that says it is the last they used */
  function payIntoDraw(body,row){
      var offer=payInto(PS.rail);
      if(offer.length===1) PS.acct=offer[0].key;
      if(row){
        body.appendChild(payRows(tw('pay.into'),[payRow('payIntoRow',acct(PS.acct).name,PS.used&&PS.used.acct===PS.acct&&PS.used.rail===PS.rail?tw('pay.last'):'',
          offer.length>1?function(){ payAskOpen('acct','#payIntoSel'); }:null)])); return;
      }
      if(offer.length){
        var fi=el('label','amb-field payinto'), sw=el('span','amb-select'), sel=el('select','amb-input');
        fi.id='payInto'; fi.appendChild(el('span','amb-field__label',tw('pay.into')));
        sel.id='payIntoSel'; sel.name='payInto';
        if(offer.length>1){ var o0=el('option','',tw('pay.intoPick')); o0.value=''; sel.appendChild(o0); }
        offer.forEach(function(a){ var o=el('option','',a.name); o.value=a.key; sel.appendChild(o); });
        sel.value=PS.acct||'';
        sel.addEventListener('change',function(){ PS.acct=sel.value; drawPay(); });
        sw.appendChild(sel); sw.appendChild(ambIcon('chevron','amb-icon--sm')); fi.appendChild(sw); body.appendChild(fi);
      } else if(!payNumAsked){ var na=el('p','amb-basis',tw('pay.noAcct')); na.id='payNone'; body.appendChild(na); }
  }
  function payDetailsDraw(body,c,cash){
    /* the details of the account chosen, each a Plate row with its own copy: the code and Save for a code, the number for Transfer, the biller code and Ref-1 for
       JomPAY (Ref-2 is left empty), then the figure on every rail and the username as the reference on a code and on Transfer only (his B1). Copy and Save
       leave for the banking app and so mark the visit away, the net for a phone that reloads while they pay. */
    var L=el('div','amb-plate payref'), said=statusLine(PS.said), ac=acct(PS.acct), rail=PS.rail, rw=ac&&rail==='qr'?rowsOf(PS.acct):null,
        num=ac&&rail==='transfer'?numOf(PS.acct):'', jom=ac&&rail==='jompay'?jomOf(PS.acct):null;
    said.hidden=!PS.said;
    /* away: copying a detail is leaving for their banking app (a customer back from paying did not
       know where to go on): it marks the visit, so coming back, or a reload while away, turns the sheet to Did you send and the slip */
    function plate(id,label,value,flag,copy,labelKey,away){
      var r=el(copy===null?'div':'button','amb-plate__row'), tx=el('span','amb-plate__text'); r.id=id;
      if(copy!==null){ r.type='button'; r.setAttribute('aria-label',tw(labelKey)); }
      tx.appendChild(el('span','amb-plate__label',label)); tx.appendChild(el('span','amb-plate__value',value));
      if(flag) tx.appendChild(el('span','amb-muted payflag',flag));
      r.appendChild(tx);
      if(copy!==null){
        var ac2=el('span','amb-plate__act'); ac2.appendChild(ambIcon('copy','amb-icon--sm')); r.appendChild(ac2);
        r.addEventListener('click',async function(){
          if(away&&PS&&payAmt()) payAway(payAmt());
          var s2=typeof copy==='function'?copy():copy, t; try{ await navigator.clipboard.writeText(s2); t=tw('pay.copied'); }catch(e){ t=tw('pay.copyFail'); }
          if(!PS) return; PS.said=t; said.textContent=t; said.hidden=false;
        });
      }
      L.appendChild(r); return r;
    }
    if(rw){
      body.appendChild(codePanel(ac,rw));
      var sv=el('button','amb-pill amb-pill--quiet',tw('pay.codeSave')); sv.type='button'; sv.id='paySave';
      sv.addEventListener('click',function(){ codeSave(said); });
      body.appendChild(sv); body.appendChild(el('p','amb-basis',tw('pay.codeHint')));
    }
    if(num) plate('payAcctNo',tw('pay.acctNo'),groupFours(num),ac.bank||ac.name,num,'pay.acctCopy',true);
    if(ac&&ac.note) plate('payNote',tw('pay.note'),ac.note,'',null);   /* the account's one line, which banks cannot send to it (Wise); read, never copied. Shown on the code path too (Wise takes QR now) */
    if(jom){
      plate('payBiller',tw('pay.biller'),jom.biller,ac.name,jom.biller,'pay.billerCopy',true);
      plate('payRef1',tw('pay.ref1'),jom.ref1,'',jom.ref1,'pay.ref1Copy',true);
      plate('payRef2',tw('pay.ref2'),tw('pay.ref2Empty'),'',null);
    }
    if(!cash) plate('payAmtRow',tw('pay.amount'),rm(payAmt()||c.fig),'',function(){ return (payAmt()||c.fig).toFixed(2); },'pay.amountCopy',false);
    if(rail!=='jompay') plate('payRef',tw('pay.ref'),user,tw('pay.refHint'),user,'pay.refCopy',false);
    if(!cash){ body.appendChild(L); body.appendChild(said); }
  }
  /* they have paid, or have copied or saved a detail and are back: the one question, with the figure, the way and the bank as they stand */
  function payAway(a){ PS.away={amt:a, rail:PS.rail, acct:PS.acct, gone:false}; payqPut(); }
  function payAsk(a){ payAway(a); PS.step='check'; PS.said=''; drawPay(); }
  /* the one filled control, and above it what it does or what is still to choose */
  function drawPayFoot(){
    var foot=document.getElementById('payFoot'), a=payAmt(), rail=PS.rail, ready=!!(rail&&PS.acct&&a);
    foot.textContent='';
    if(rail==='cod'){
      foot.appendChild(el('p','amb-basis paycap',tw('pay.cashCap')));
      var cb=el('button','amb-pill amb-pill--block',cashWord()); cb.type='button'; cb.id='payGo'; cb.disabled=!!PS.busy;
      cb.addEventListener('click',cashSend); foot.appendChild(cb);
      if(PS.said){ var l=statusLine(PS.said); l.className+=' paysaid'; foot.appendChild(l); }
      return;
    }
    /* THE PILL LIGHTS AS SOON AS AN ACCOUNT IS CHOSEN, and is I have paid on every rail: it goes straight to Did you send, and nothing on
       the sheet opens anywhere else. */
    /* on the short sheet they have paid this way before, so the steps are not told again; what is still to choose always is */
    if(!(ready&&PS.used&&PS.used.acct===PS.acct&&PS.used.rail===rail)) foot.appendChild(el('p','amb-basis paycap',ready?tw(rail==='qr'?'pay.capQr':rail==='jompay'?'pay.capJompay':'pay.capTransfer')
      :!a?tw('pay.sayHowMuch',{rm:rm(PS.ctx.fig)}):tw(!rail?'pay.chooseHow':PS.last&&payNumAsked?'pay.finding':'pay.chooseAcct')));
    var go=el('button','amb-pill amb-pill--block',tw('pay.iPaid')); go.type='button'; go.id='payGo'; go.disabled=!ready;
    if(ready) go.addEventListener('click',function(){ payAsk(a); });
    foot.appendChild(go);
  }
  /* ---- S6 6.5 (his D7): ON RETURN THE SHEET ASKS ONCE. Leaving for their bank's app (the page hidden, or the window left)
     and coming back turns the sheet to one question, never a tap beside the account number: Not yet goes back and asks
     nothing more until a detail is copied or saved again; Yes records a CLAIM, which stays "sent, waiting" until he answers. */
  /* S6 fix: THE QUESTION OUTLIVES A RELOAD. A saved app is often reloaded or evicted while they are in their bank's app,
     and the question lived in memory alone, so they came back to Pay with nothing asked. What Show opened is kept on this
     device for two hours (the way, his account, the figure and the order it was for, with a short mark of the account,
     never the username), and the next open asks it, if something is still to pay there. Yes, Not yet and closing the
     sheet clear it; so does Log out. His read-only view keeps nothing. */
  var PAYQ='salt-stmt-payq';
  function payqWho(u){ var h=2166136261; for(var i=0;i<u.length;i++){ h^=u.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h.toString(36); }
  function payqPut(){ if(view||!PS||!PS.away) return;
    try{ localStorage.setItem(PAYQ,JSON.stringify({who:payqWho(user), at:Date.now(), kind:PS.ctx.kind, id:PS.ctx.id||null,
      away:{amt:PS.away.amt, rail:PS.away.rail, acct:PS.away.acct}})); }catch(e){ /* this visit only */ } }
  function payqDrop(){ try{ localStorage.removeItem(PAYQ); }catch(e){} }
  function payqBack(){
    if(view||PS||!paySh) return;
    var q=null; try{ q=JSON.parse(localStorage.getItem(PAYQ)||'null'); }catch(e){ q=null; }
    if(!q) return;
    var w=q.away||{}, ctx=q.kind==='order'?(oFind(q.id)?orderCtx(q.id):null):acctCtx();
    if(q.who!==payqWho(user)||!(Date.now()-q.at<2*3600e3)||!ctx||!(ctx.fig>0.004)||!(w.amt>0)||!acct(w.acct)){ payqDrop(); return; }
    PS={ctx:ctx, part:false, amt:'', rail:w.rail, acct:w.acct, said:'', step:'check', away:{amt:w.amt, rail:w.rail, acct:w.acct, gone:false}, last:null, used:null, ask:{}, busy:false,
      from:null, back:q.kind==='order'?'pay:'+q.id:'pay:now'};
    bkOpen('pay',closePay);
    sheetUp(paySh); behind(); drawPay();
    try{ paySh.focus(); }catch(e){}
  }
  function payGone(){ if(PS&&PS.away) PS.away.gone=true; }
  function payBack(){ if(PS&&PS.away&&PS.away.gone&&PS.step==='pay'){ PS.step='check'; PS.said=''; drawPay(); } }
  document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='hidden') payGone(); else payBack(); });
  window.addEventListener('blur',payGone); window.addEventListener('focus',payBack);
  function drawPayCheck(){
    var body=document.getElementById('payBody'), foot=document.getElementById('payFoot'), w=PS.away, a=acct(w.acct), qr=w.rail==='qr', jom=w.rail==='jompay';
    body.textContent=''; foot.textContent='';
    document.getElementById('payT').textContent=tw('pay.payRm',{rm:rm(w.amt)});
    var box=el('div','paycheck'); box.appendChild(ambIcon(qr?'qr':jom?'doc':'bank','paycheck__mark'));
    box.appendChild(el('h3','amb-section',tw('pay.did',{rm:rm(w.amt)})));
    box.appendChild(el('p','amb-basis',tw(qr?'pay.byScan':jom?'pay.byJompay':'pay.byTransfer',{a:a.name, u:user})));
    body.appendChild(box);
    body.appendChild(setW(el('p','amb-basis'),'pay.tell'));
    /* F13: a slip, where his key is filed */
    slipKeyLoad();
    if(SLIPKEY) body.appendChild(slipBlock());
    /* Show again redraws the same details on the sheet, the way and the account as they were, and links nowhere */
    var again=el('button','amb-pill amb-pill--quiet payagain',tw(qr?'pay.againCode':jom?'pay.againJompay':'pay.againAcct')); again.type='button'; again.id='payAgain';
    again.addEventListener('click',function(){
      if(!PS||!PS.away) return;
      PS.step='pay'; PS.said=''; PS.part=w.amt<PS.ctx.fig-0.004; PS.amt=PS.part?w.amt.toFixed(2):''; PS.away.gone=false; drawPay();
    });
    body.appendChild(again);
    var no=el('button','amb-pill amb-pill--quiet amb-pill--block',tw('pay.notYet')); no.type='button';
    no.addEventListener('click',function(){ PS.step='pay'; PS.away=null; PS.said=''; payqDrop(); drawPay(); });
    var yes=el('button','amb-pill amb-pill--block',tw('pay.yes',{rm:rm(w.amt)})); yes.type='button'; yes.id='paySent'; yes.disabled=!!(PS.busy||PS.slipBusy);
    yes.addEventListener('click',claimSend);
    foot.appendChild(yes); foot.appendChild(no);
    if(PS.said){ var l=statusLine(PS.said); l.className+=' paysaid'; foot.appendChild(l); }
  }
  /* the claim: on the order, or on the account for To pay now (rows he entered on the desk as well). The id stays with
     the figure, the way and the account it was minted for, so a retry is recorded once. Its answer is beside Yes. */
  async function claimSend(){
    if(!PS||PS.busy) return;
    var ps=PS, c=ps.ctx, w=ps.away, fig=w.amt.toFixed(2), key=(c.kind==='order'?c.id:'account')+':claim', mine=ticket;
    var sl=ps.slip&&ps.slip.sealed, body={amount:+fig, method:w.rail, account:w.acct, rid:ridFor(key,fig+' '+w.rail+' '+w.acct)};
    if(sl) body.slip=sl;   /* F13: sealed on this phone; the site files the ciphertext and the claim names it */
    ps.busy=true; ps.said=''; drawPay();
    var r=await api(c.kind==='order'?'/orders/'+encodeURIComponent(c.id)+'/pay':'/account/claim', body);
    if(mine!==ticket||PS!==ps) return;
    ps.busy=false;
    if(!(r.body&&r.body.ok)){ ps.said=wErr(r.body,'pay.notRecorded'); drawPay(); return; }
    ridDone(key); closePay();
    if(c.kind==='order'){ var o=oFind(c.id); if(o) tapSaid(o,'pay',tw(sl?'pay.claimedSlip':'pay.claimed')); }
    await loadOrders(); if(mine!==ticket) return;
    setHold(); drawOrder(); drawPayHead();
  }

  /* ==== S7 7.1: HOME, THE PLACE THAT OPENS FIRST ====================================
     Three questions: what do I owe, what needs me, and what do I order again. TO PAY NOW is stage 6's (drawPayHead):
     the sealed figure with its due date and the one filled Pay, which opens the pay sheet (over the line, the overdue
     amount first, in the words the pay screen says);
     NEEDS YOU is an order with a reply not yet shown on this device, goods ready to collect, or goods all with them and
     not yet paid for, which the sealed figure takes in only at the next publish (S7-R6); COMING UP is an order
     agreed and not yet handed over, with what is still to pay, now or when it arrives, then any part the publish sealed
     that no order accounts for (comingParts). A new account says there is
     nothing on it yet, and Prices and ordering work from here. Each part is drawn afresh and put on the page only
     where it reads differently, so a poll moves nothing that has not changed. A row opens its order in Orders. */
  function homePart(id,n){ var was=document.getElementById(id); if(!was) return; n.id=id; grey(n,locked); if(was.outerHTML!==n.outerHTML) was.replaceWith(n); }
  function drawHome(){
    /* V5: a locked account still sees Home, greyed out; only To pay now is live */
    var parts={hNeeds:homeNeeds, hAgain:homeAgain, hThread:homeThread, hComing:homeComing, hRate:homeRate, hSupply:homeSupply, hPool:homePool, hReward:homeReward, hYear:homeYear};
    Object.keys(parts).forEach(function(id){ homePart(id,parts[id]()); });
    morePlace(); todaySay();
    thDraw();
    wayDraw();
    bsPatch();
    drawPayHead();
    placeCounts();
    placeTitle();
  }
  /* THE MOVE TO AMBIENT: Home is drawn in Ambient's parts only. A part's heading is a section heading with its count in the note;
     an order, a group order, a size to order again, a book's light and the reward are rows of a list (a thumb, a title, a second line, what
     trails); the book's mark is the mark thumb ringed in its hue (amb-kind-N, N from PSYM's order less its blank), carrying the app's own
     drawing, never a product word; a state is a word of the second line, never a chip inside a row, except a book's light, which
     is a chip as the plan has it. A part draws nothing it has no words for, and the boxes take no place of their own (design/site.css). */
  function ambIcon(name,cls){
    var NS='http://www.w3.org/2000/svg', s=document.createElementNS(NS,'svg'), u=document.createElementNS(NS,'use');
    s.setAttribute('class','amb-icon'+(cls?' '+cls:'')); s.setAttribute('aria-hidden','true'); u.setAttribute('href','#amb-'+name); s.appendChild(u); return s;
  }
  function markThumb(product,size){
    var NS='http://www.w3.org/2000/svg', k=pfam(product), b=COINB.indexOf(k), v=pvar(product);
    /* A VARIANT IS ITS FAMILY'S COIN with its word a superscript at the top left and its number a subscript at the bottom right
       (markThumbHtml's twin), in the family's hue; 56px at the least, so a 36px or 44px coin of a variant is drawn at 56, its shape drawn below as any coin's */
    if(v){
      var e=pvarParts(v), z=size==='sm'||size==='md'?'':size, x=el('span','amb-thumb amb-thumb--ring amb-thumb--element'+(z?' amb-thumb--'+z:'')+(b>=0&&b<6?' amb-kind-'+(b+1):''));
      x.setAttribute('aria-hidden','true'); x.setAttribute('data-shape',pshape(product)+',');   /* a row tells a reader the shape and the variant, then its title: Capsule Jelly 100, 4 units */
      x.appendChild(el('span','amb-thumb__corner',e.word)); size=z;
    }
    var t=el('span','amb-thumb amb-thumb--ring amb-thumb--mark'+(size?' amb-thumb--'+size:'')+(b>=0&&b<6?' amb-kind-'+(b+1):'')); t.setAttribute('aria-hidden','true'); t.setAttribute('data-shape',shapeWord(product));   /* the shape alone (a variant's coin takes this shape and letter into its own thumb, above) */
    var svg=document.createElementNS(NS,'svg'), d=document.createElementNS(NS,'path');
    svg.setAttribute('class','amb-thumb__shape'); svg.setAttribute('viewBox','0 0 24 24'); d.setAttribute('d',PSYM[k]||PSYM._); svg.appendChild(d);
    t.appendChild(svg);
    if(v){ x.appendChild(svg); if(e.num) x.appendChild(el('span','amb-thumb__foot',e.num)); return x; }
    return t;
  }
  /* a row's second line or title: words, or a node */
  function hSlot(cls,x){ var s=el('span',cls); if(x!=null&&typeof x==='object') s.appendChild(x); else if(x!=null) s.textContent=String(x); return s; }
  /* AN ORDER THAT HAS MOVED PART WAY SHOWS TWO SLIM LANES UNDER ITS SECOND LINE, goods handed over on top and money paid
     beneath, on one fixed scale. paceOf reads the order and the owed figure of the surface that draws it (dueOf on the customer's page, ordDue on his), so a credit
     counts and the lane agrees with what is owed; a claim not yet received never fills it. A measure is none within 0.0004 of a unit or 0.004 of nothing, full
     within the same of its whole, else part. The lanes are drawn from the first movement until both are complete: never when both are none, never when both are full. */
  function paceOf(o,due){
    var qty=+o.qty||0, whole=(+o.total||0)+(+o.delivery||0);
    if(!(qty>0)||!(whole>0.004)) return null;
    var mv=Math.min(qty,Math.max(0,+o.moved||0)), left=Math.min(whole,Math.max(0,+due||0)), paid=+(whole-left).toFixed(2);
    var g=mv<=0.0004?'none':mv>=qty-0.0004?'full':'part', m=paid<=0.004?'none':left<=0.004?'full':'part';
    return {qty:qty, moved:g==='full'?qty:g==='none'?0:mv, whole:whole, paid:m==='full'?whole:m==='none'?0:paid, goods:g, money:m, draw:!(g==='none'&&m==='none')&&!(g==='full'&&m==='full')};
  }
  function paceNum(n){ return String(Math.round((+n||0)*1000)/1000); }
  function paceNode(p){
    var s=el('span','amb-pace'), g=el('progress','amb-meter amb-pace__lane'), m=el('progress','amb-meter amb-pace__lane amb-pace__lane--paid');
    s.setAttribute('aria-hidden','true');
    g.setAttribute('max',String(p.qty)); g.setAttribute('value',String(p.moved)); m.setAttribute('max',String(p.whole)); m.setAttribute('value',String(p.paid));
    s.appendChild(g); s.appendChild(m); return s;
  }
  /* the order card's two labelled meters, goods first, as Ambient's meter rows (the pace's two fills by amb-meter--goods and amb-meter--paid): the row's name, its figure at the
     trail ("2.5 of 5"), and the meter's own words. A bare meter row: no thumb, the Bill's head already says whose order it is (a coin twice
     over made the two rows heavier than the lines under them). k, figures and words are [goods, money] */
  function paceMeterRows(o,p,k,figures,words){
    return [['goods',k[0],figures[0],words[0],p.qty,p.moved],['paid',k[1],figures[1],words[1],p.whole,p.paid]].map(function(x){
      var li=el('li','amb-row amb-row--meter'), tx=el('span','amb-row__text'), tr=el('span','amb-row__trail'), m=el('progress','amb-meter amb-meter--'+x[0]);
      li.setAttribute('data-pace-row',x[0]);
      tx.appendChild(el('span','amb-row__title',x[1])); li.appendChild(tx);
      tr.appendChild(el('span','amb-row__amount',x[2])); li.appendChild(tr);
      m.setAttribute('max',String(x[4])); m.setAttribute('value',String(x[5])); m.setAttribute('aria-label',x[3]); li.appendChild(m);
      return li;
    });
  }
  /* what the lanes say in words, one clause for each measure that is strictly part (none and full say nothing: the row's own words carry them) */
  function paceWords(o,p){
    var w=[];
    if(p.goods==='part') w.push(tw(o.mode==='deliver'?'pace.delivered':'pace.collected',{m:paceNum(p.moved),q:paceNum(p.qty)}));
    if(p.money==='part') w.push(tw('pace.paid',{p:rm(p.paid),t:rm(p.whole)}));
    return w.join(', ');
  }
  /* an order's pace as a row draws it, from the customer's own figures (dueOf, their credit counted): while it is agreed, as the goods are not theirs before, and the pace is due.
     There is no loss colour on a customer's lanes */
  function orderPace(o){
    if(!oPayable(o)) return null;
    var p=paceOf(o,dueOf(o)); if(!p||!p.draw) return null;
    return {node:paceNode(p), words:paceWords(o,p)};
  }
  /* a row: whole a button; or static, an li carrying controls of its own. attrs is {name:value}; pace is {node, words} from orderPace, standing straight after the second line */
  function hRow(p){
    var b=el(p.tag||'button','amb-row'+(p.meter?' amb-row--meter':'')); if(b.tagName==='BUTTON') b.type='button';
    Object.keys(p.attrs||{}).forEach(function(k){ b.setAttribute(k,p.attrs[k]); });
    if(p.thumb) b.appendChild(p.thumb);
    var tx=el('span','amb-row__text'), shp=p.thumb&&p.thumb.getAttribute('data-shape');
    /* the mark is named to a reader, once: a title that opens with the shape's name has said it, or a second line that does (named) */
    if(shp&&!p.named&&!(p.title&&p.title.nodeType===1&&p.title.hasAttribute('data-named'))) tx.appendChild(el('span','amb-vh',shp)); tx.appendChild(hSlot('amb-row__title',p.title)); if(p.sub!=null&&p.sub!=='') tx.appendChild(hSlot('amb-row__sub',p.sub));
    if(p.pace) tx.appendChild(p.pace.node);
    b.appendChild(tx);
    if(p.age||p.amount||p.act){
      var tr=el('span','amb-row__trail'+(p.age&&(p.amount||p.act)?' amb-row__trail--stack':''));
      if(p.age) tr.appendChild(el('span','amb-row__age',p.age));
      if(p.amount) tr.appendChild(el('span','amb-row__amount',p.amount));
      if(p.act) tr.appendChild(el('span','amb-row__act',p.act));
      b.appendChild(tr);
    }
    /* the lanes are for the eye alone: a row with no name of its own is named by what it says, then by what its lanes say */
    if(p.pace&&p.pace.words&&!(p.attrs&&p.attrs['aria-label'])){
      var said=[].map.call(b.querySelectorAll('.amb-row__text>.amb-vh,.amb-row__title,.amb-row__sub,.amb-row__age,.amb-row__amount,.amb-row__act'),function(n){ return n.textContent.trim(); }).filter(Boolean);
      b.setAttribute('aria-label',said.concat(p.pace.words).join(', '));
    }
    return b;
  }
  function hList(rows){ var ul=el('ul','amb-list amb-list--ruled'); rows.forEach(function(r){ var li=el('li'); li.appendChild(r); ul.appendChild(li); }); return ul; }
  /* a part of a place: its rows stand on one card, as Orders' does */
  function hCard(rows){ var ul=hList(rows); ul.className='amb-list amb-list--card'; return ul; }
  /* a list whose rows are already li (a row with controls of its own) */
  function hUl(lis){ var ul=el('ul','amb-list amb-list--ruled'); lis.forEach(function(r){ ul.appendChild(r); }); return ul; }
  function hHead(t,n){ var h=el('h2','amb-section amb-section--quiet',t); if(n) h.appendChild(el('span','amb-section__note',' '+String(n))); return h; }
  function lcFirst(t){ t=String(t||''); return /^[A-Z](?![A-Z0-9])/.test(t)?t.charAt(0).toLowerCase()+t.slice(1):t; }
  /* the second line of an order's row: its state as a word, then why it is here */
  function hSub(o,what){
    var s=el('span'), st=el('span',(o.status==='acknowledged'||o.status==='done'||oPayable(o))&&!(o.status==='ready'&&!movedAll(o))?'amb-pos':null,stateWord(o));
    s.appendChild(st); if(what) s.appendChild(document.createTextNode(', '+lcFirst(what))); return s;
  }
  /* the Orders row, with Home's own sentence for why it is here */
  function homeRow(o,what){
    return hRow({attrs:{'data-row':o.id}, thumb:markThumb(o.product), title:bookTitle(o.product,o.qty,oUnit(o)), sub:hSub(o,what), pace:orderPace(o),
      age:oDay(o.at), amount:rm(o.total+(+o.delivery||0))});
  }
  function homeRowGo(o,what){ var r=homeRow(o,what); r.addEventListener('click',function(){ oOpen(o.id); }); return r; }
  function toCollect(o){ return o.status==='ready'&&o.mode!=='deliver'&&!movedAll(o); }
  /* handed over in full and still owing: counted on Orders from the handover, so Home says it too (S7-R6 and S7R-4) */
  function withYouOwing(o){ return movedAll(o)&&oOwes(o); }
  /* a row that opens something says so by the chevron alone */
  function hGo(r){ var tr=el('span','amb-row__trail'); tr.appendChild(ambIcon('next','amb-icon--sm')); r.appendChild(tr); return r; }
  function homeNeed(o){ return replyWaiting(o)||toCollect(o)||withYouOwing(o); }
  /* WITH NOTHING WAITING ON THEM, THEIR LATEST OPEN ORDER STANDS THERE, how far it has come in words; it was a bar over the tabs, which covered the page it told of. Coming up, under
     More, then holds the others */
  function homeLead(){ if(view||orders.some(homeNeed)) return null; return orders.filter(function(o){ return !oClosed(o); }).sort(function(a,b){ return String(b.at).localeCompare(String(a.at)); })[0]||null; }
  function comingWhy(o){ var c=oClaimed(o), t=o.status==='placed'?tw('hc.placed'):oToPay(o)>0.004?tw('hc.still'+payWhenKey(o),{rm:rm(oToPay(o))}):tw('hc.paid'); return t+(c>0?'. '+tw('hc.sent',{rm:rm(c)}):''); }
  function homeNeeds(){
    var box=el('div'), list=orders.filter(homeNeed), lead=homeLead();
    if(ordersFailed) box.appendChild(unreadNode('ord.unread',retryOrders));
    if(!list.length&&!lead) return box;
    box.appendChild(el('h2','amb-vh',tw(lead?'hl.h':'x.needs')));
    if(lead) list=[lead];
    /* what it is and why it is here, no more: its day, its figure and how far it has come are on the order, one tap on */
    box.appendChild(hCard(list.map(function(o){
      var m=(o.msgs||[]).filter(function(x){ return x.by==='desk'; }).pop(), t=m?LINKS.plain(m.text||''):'';
      var r=hRow({attrs:{'data-row':o.id}, thumb:markThumb(o.product), title:bookTitle(o.product,o.qty,oUnit(o)), sub:hSub(o,o===lead?comingWhy(o):replyWaiting(o)?tw('hn.reply',{t:t.length>120?t.slice(0,117)+'...':t})
        :withYouOwing(o)?tw('hn.owing',{rm:rm(oToPay(o))}):o.point?tw('pt.at',{c:o.point}):'')});
      r.addEventListener('click',function(){ oOpen(o.id); }); return hGo(r);
    })));
    return box;
  }
  /* F10: an order to rate, from two days after its last handover for two weeks, each with its stars under it */
  function homeRate(){
    var box=el('div'), list=orders.filter(rateHome);
    if(!list.length) return box;
    box.appendChild(hHead(tw('rt.ask'),list.length>1?list.length:0));
    list.forEach(function(o){
      box.appendChild(hCard([homeRowGo(o,tw('rt.row',{d:ymdDay(o.movedOn)}))]));
      box.appendChild(rateStrip(o));
      var tp=oTap(o); if(tp.k==='rate'&&tp.t) box.appendChild(statusLine(tp.t));
    });
    return box;
  }
  /* A GROUP ORDER (the pool): one row each, between Needs you and Coming up. Its mark and size, how many units are in of its target,
     and the day it closes; Join is its one action while it is open, they are not in and their list sells the size; a row they are
     in opens their order. A pool he has closed reads Closed, their order acknowledged next. Nothing wakes a phone to say one is open. */
  function homePool(){
    var box=el('div'); if(!session||view||!pools.length) return box;
    box.appendChild(hHead(tw('hp.h'),pools.length>1?pools.length:0));
    box.appendChild(hCard(pools.map(function(p){
      var inn=!!p.joined, shut=p.state!=='open', sold1=oSoldHas(p.product,p.q), u=unitFor(p.product), said=[];
      said.push(shut?tw('hp.closed'):inn?tw('hp.joined',{q:unitsOf(p.q,u)}):tw('hp.in',{n:p.unitsIn,t:unitsOf(p.target,u)}));
      if(inn&&!shut) said.push(tw('hp.in',{n:p.unitsIn,t:unitsOf(p.target,u)}));
      if(p.closesOn&&!shut) said.push(tw('hp.closes',{d:Dd(ymdDay,p.closesOn)}));
      var r=hRow({tag:inn?'button':'li', attrs:{'data-pool':p.id}, thumb:markThumb(p.product), title:bookTitle(p.product,p.q,u), sub:said.join(' ')});
      if(inn) r.addEventListener('click',function(){ if(oFind(p.joined)) oOpen(p.joined); else placeShow('order'); });
      else if(!shut&&sold1){
        var tr=el('span','amb-row__trail'), j=el('button','amb-pill amb-pill--sm',tw('hp.join')); j.type='button'; j.setAttribute('data-pool-join',p.id);
        j.addEventListener('click',function(){ poolOpen(p,j); });
        tr.appendChild(j); r.appendChild(tr);
      }
      return r;
    })));
    return box;
  }
  function homeComing(){
    /* V2: an order at Ready still owing is a line of To pay now, so it leaves Coming up, but only where those lines are drawn (no Pay); under the Pay they are one line, and it stands here */
    var due=nowOf(), rows0=!payOn(due,invTotal(due)), lead=homeLead(), box=el('div'), more=comingParts(),
      list=orders.filter(function(o){ return OPEN_ST.indexOf(o.status)>=0&&!movedAll(o)&&!homeNeed(o)&&o!==lead&&!(rows0&&readyDue(o)); });
    if(!list.length&&!more.length) return box;
    box.appendChild(hHead(tw('hc.h')));
    var rows=list.map(function(o){ return homeRowGo(o,comingWhy(o)); });
    more.forEach(function(p){ rows.push(partRow(p)); });
    box.appendChild(hCard(rows));
    return box;
  }
  /* S7 polish: ONE LIST, ONE ROW. A part no order of theirs accounts for (a row he entered on the desk) is a row of the same Coming up, as every
     order above it is: its mark and size, then (S6 fix) its due day and never an offer to pay now, which Home has no control for; the day and
     the figure at the side. There is no order to open, so a tap opens Account, whose statement carries the row. */
  function partRow(p){
    var sub=el('span'); sub.appendChild(bookTitle(p.product,p.qty,unitFor(p.product))); coverTo(sub,p);
    var b=hRow({attrs:{'data-part':'1'}, named:true, thumb:markThumb(p.product), title:tw(p.resale?'hc.dueOnReceiptF':'hc.dueOnReceipt'), sub:sub,
      age:p.date?oDay(p.date):'', amount:rm(p.rm)});
    b.addEventListener('click',function(){ placeShow('stmt',true); });
    return b;
  }
  /* S7 7.4: ORDER AGAIN. A row for each thing they have ordered (a size, a way and a place), newest first, while that size
     is still on their list, at TODAY'S price, read off the list: a tap opens the check with the same size, way and place,
     so the second tap places it. The note is not carried: it was about that order. A declined or cancelled order is not
     offered again. A new account, or one whose orders are all off the list, is offered the list's first sizes, which open
     the sheet at that size. Nothing is offered over the line or on his read-only view. */
  function againList(){
    var seen={}, out=[];
    orders.slice().sort(function(a,b){ return String(b.at).localeCompare(String(a.at)); }).forEach(function(o){
      if(!oAgainOk(o)) return;
      var way=o.mode==='deliver'?'deliver':'collect', where=way==='deliver'?String(o.place||''):'', k=[o.product,o.qty,way,where,!!o.forFriend].join('|');
      if(seen[k]) return; seen[k]=1;
      out.push({product:o.product, q:o.qty, mode:way, place:where, forFriend:!!o.forFriend, id:o.id});
    });
    return out;
  }
  function againOpen(a,tile){
    draft.mode=a.mode; draft.place=a.place; draft.placeWas=a.place; draft.say=''; draft.noteOpen=false;
    /* nothing of an earlier sheet rides into this one: its day, its window, its sheet id */
    draft.when='soon'; draft.wantBy=''; draft.slot=''; draft.sheetKeep='';
    if(assoc) draft.forFriend=a.forFriend;
    startPlace=a.mode==='deliver'?(a.place||''):'';
    sheetOpen(a.product,a.q,tile,null,null,a);
    if(osh&&draft.step==='form'&&!formWhy()) reviewSheet();
  }
  /* AVAILABILITY, one row a book on their list, its mark ringed in its hue and the light
   in words (Available, Selling fast, Low on stock, Pre-order), More by DD Mon under any but green with the owner's day; no figure.
   The light is a chip with its dot and word (Low on stock coloured, Pre-order plain, Available coloured, Selling fast plain
   with its word), at the side of the book's shape and its name. A row opens Prices at that book. Sealed with the list, so it is
   as fresh as the last publish, and nothing here refuses an order. */
  function hLight(l){
    /* red is Pre-order, an invitation, so it is the plain chip with its word, never the negative tone */
    var c=el('span','amb-chip'+(l==='green'?' amb-chip--pos':l==='amber'?' amb-chip--warn':'')); c.setAttribute('data-light',l);
    c.appendChild(el('span','amb-chip__dot')); c.appendChild(document.createTextNode(tw('sup.'+l))); return c;
  }
  function homeSupply(){
    var box=el('div'), list=sold().filter(supLit); if(!bundle||!list.length) return box;
    box.appendChild(hHead(tw('av.h')));
    box.appendChild(hCard(list.map(function(p){
      var s=supLit(p), sub=s.light!=='green'&&dmShort(s.by,'en')?tw('sup.by',{d:Dd(dmShort,s.by)}):s.light==='red'&&!ro()&&!hold?tw('sup.pre'):'';
      var b=hRow({attrs:{'data-sup':p.product}, thumb:markThumb(p.product), title:shapeName(p.product), sub:sub}), tr=el('span','amb-row__trail'); tr.appendChild(hLight(s.light)); b.appendChild(tr);
      b.addEventListener('click',function(){ placeShow('prices',true); var pn=supPanes[p.product]; if(pn&&pn.scrollIntoView) pn.scrollIntoView({block:'start'}); });
      return b;
    })));
    return box;
  }
  /* ORDER (his yes of 27 Dec 2026: the last order first, one tap to its check): the newest thing they ordered that their list still sells, at today's price, with Order again; then
     Something else, which is Shop, its second line what an order now means while the Counter is open (todaySay). A new account has the sizes it can start from and the whole list */
  function homeAgain(){
    var box=el('div'); if(!bundle||ro()||hold||!sold().length) return box;
    var a=againList()[0], start=!a, rows=[];
    box.appendChild(el('h2','amb-section',tw(!start?'ho.order':fresh()?'ha.first':'ha.start')));
    function soldIn(x){ return soldFor(!!(assoc&&x.forFriend)).filter(function(P){ return P.product===x.product; })[0]; }
    if(!start){
      /* only the pill is the control, so a tap on the row's words opens nothing; the tap reads the row from its own closure, nothing of the book in an attribute (S7R-2) */
      var P0=soldIn(a), r=hRow({tag:'li', thumb:markThumb(a.product), title:bookTitle(a.product,a.q,P0.unit,', '+rm(priceAt(P0,a.q))), sub:tw('ho.'+(a.mode==='deliver'?'deliv':'coll')+(a.forFriend?'F':''),{p:a.place})}),
        tr=el('span','amb-row__trail'), pb=el('button','amb-pill amb-pill--quiet amb-pill--sm',tw('ha.again'));
      pb.type='button'; pb.setAttribute('data-hagain','1'); pb.addEventListener('click',function(){ againOpen(a,pb); });
      tr.appendChild(pb); r.appendChild(tr); rows.push(r);
    } else sold().forEach(function(P){ P.sizes.slice(0,2).forEach(function(z){ if(rows.length>3) return;
      var b=hRow({attrs:{'data-hagain':'1'}, thumb:markThumb(P.product), title:bookTitle(P.product,z.q,P.unit), sub:rm(priceAt(P,z.q))}), li=el('li');
      b.querySelector('.amb-row__sub').classList.add('mono');   /* the price is a figure, and figures are mono (C19) */
      b.addEventListener('click',function(){ goOrder(P.product,z.q); }); li.appendChild(b); rows.push(li);
    }); });
    if(!fresh()){
      var ob=hRow({attrs:{'data-start':'other'}, title:tw('ho.other'), sub:hoursOpen()?tw('today.openB'):''}), oi=el('li');
      ob.addEventListener('click',function(){ goOrder(); }); oi.appendChild(hGo(ob)); rows.push(oi);
    }
    var ul=hUl(rows); ul.className='amb-list amb-list--card'; box.appendChild(ul);
    /* a new account's one filled control, under the sizes it can start from: the whole list (S7-R5) */
    if(fresh()){ var sp=el('button','amb-pill amb-pill--block',tw('ha.all')); sp.type='button'; sp.id='hPrices';
      sp.addEventListener('click',function(){ placeShow('prices',true); }); box.appendChild(sp); }
    return box;
  }
  /* THE NEAREST REWARD, an associate's alone, across the books that carry one: its mark, the meter to the next unit and what is theirs to
     take, in the card's own words. Never a level; never the units to go, which is a margin figure the card does not carry. A tap is Rewards. */
  function hMeter(pc,key){ var m=el('progress','amb-meter'); m.max=100; m.value=pc; m.setAttribute('aria-label',tw(key||'rew.nextAria',{p:pc})); return m; }
  function loanRows(){
    var list=(card&&Array.isArray(card.loans)?card.loans:[]).filter(function(l){ return l&&typeof l.owed==='number'&&l.owed>0.004; });
    if(!list.length) return null;
    var ul=el('ul','amb-list amb-list--ruled');
    list.forEach(function(l){
      /* the share rounds down, so a bar never says covered before it is (the card sends it in steps of 5%, tools/book.mjs CARD_LOAN_STEP) */
      var pc=Math.max(0,Math.min(100,Math.floor((+l.cleared||0)*100+1e-6)));
      var back=(+l.bySales||0)>0.004?tw('loan.backSales',{back:rm(l.back||0), sales:rm(l.bySales)}):tw('loan.back',{back:rm(l.back||0)});
      var r=hRow({tag:'li', meter:true, attrs:{'data-loan-card':l.date||''}, title:tw('loan.h',{owed:rm(l.owed)}),
        sub:tw(pc>=100?'loan.full':'loan.sub',{lent:rm(l.lent||0), on:ymdDay(l.date), back:back}), amount:pc+'%'});
      r.appendChild(hMeter(pc,'loan.aria')); ul.appendChild(r);
    });
    return ul;
  }
  function homeReward(){
    var box=el('div'); if(view||!card||!Array.isArray(card.products)) return box;
    /* a customer's card carries the share of their next loyalty unit, and nothing else; it opens nothing */
    if(!assoc){
      var lp=card.products.filter(function(p){ return p.loyal&&typeof p.loyal.next==='number'; })[0];
      /* a card with no reward may hold an open loan their sales clear; with no loyalty share the loan stands alone */
      var plh=loanRows();
      if(!lp){ if(plh){ box.appendChild(hHead(tw('hr.hLoan'))); box.appendChild(plh); } return box; }
      var lpc=Math.max(0,Math.min(100,Math.round(lp.loyal.next*100)));
      box.appendChild(hHead(tw('hr.hLoyal')));
      var lr=hRow({tag:'li', meter:true, attrs:{'data-reward':'loyal'}, thumb:markThumb(lp.product), title:tw('rew.next'), sub:'', amount:lpc+'%'});
      lr.appendChild(hMeter(lpc));
      var lu=el('ul','amb-list amb-list--ruled'); lu.appendChild(lr); box.appendChild(lu);
      if(plh) box.appendChild(plh);
      return box;
    }
    var list=card.products.filter(function(p){ return p.reward&&p.reward.next!=null; }).sort(function(a,b){ return b.reward.next-a.reward.next; }), p=list[0];
    /* an open loan their sales clear stands on Home too, under the reward, so the bar is in sight */
    var lh=loanRows();
    if(!p){ if(lh){ box.appendChild(hHead(tw('hr.hLoan'))); box.appendChild(lh); } return box; }
    var rw=p.reward, pc=Math.round(rw.next*100);
    box.appendChild(hHead(tw('hr.h')));
    var b=hRow({meter:true, attrs:{'data-reward':'assoc'}, thumb:markThumb(p.product), title:tw('rew.next'),
      sub:rw.left>0?tw(rw.held?'rew.held':'rew.ask',{left:Uq(rw.left,p.unit), p:pc}):'', amount:pc+'%', act:tw('hr.see')});
    b.appendChild(hMeter(pc));
    b.addEventListener('click',function(){ placeShow('card',true); });
    box.appendChild(hCard([b]));
    if(lh) box.appendChild(lh);
    return box;
  }
  /* THIS YEAR, off the live statement's own lines: the orders this year in Kuala Lumpur and the units of each mark, a cancelled line not
     counted (as the statement's foot counts), and a bar for each month from January to this one. The book's marks are told apart by their
     drawing, and two books' units are never summed. */
  function yearMark(svg){
    var d=svg&&svg.querySelector('path'), key=d?d.getAttribute('d'):'', hit='_';
    Object.keys(PSYM).forEach(function(k){ if(k!=='_'&&hit==='_'&&PSYM[k]===key) hit=k; });
    return hit;
  }
  function yearRows(){
    var lv=bundle&&bundle.statements.filter(function(s){ return s.live&&!s.bad&&s.body; })[0]; if(!lv) return null;
    var tp=document.createElement('template'); tp.innerHTML=lv.body;
    var y=String(klBits(new Date().toISOString()).year), out=[];
    [].forEach.call(tp.content.querySelectorAll('table.amb-table[data-lines="orders"] > tbody > tr[data-m]'),function(r){
      var m=r.getAttribute('data-m')||'', mq=r.querySelector('.stm-size');
      if(m.slice(0,4)!==y||!mq||r.classList.contains('is-off')) return;
      /* plan version 7 (7d): the book is the line's data-b, the page's own mark table; the drawing is read only for a line published before it */
      var bk=BOOKIX[parseInt(r.getAttribute('data-b'),10)];
      out.push({m:m, p:bk||yearMark(r.querySelector('.stm-q svg')), q:parseFloat(String(mq.textContent).replace(/,/g,''))||0});
    });
    return out;
  }
  /* the top of a bar chart's scale: a round number at or above the most, four equal steps from nought */
  function niceTop(m){ var st=[1,2,5,10,20,50,100,200,500,1000,2000,5000], i=0, q=Math.max(1,m)/4; while(i<st.length-1&&st[i]<q) i++; return st[i]*4; }
  function homeYear(){
    var box=el('div'); if(!bundle||view) return box;
    var rows=yearRows(); if(!rows||!rows.length) return box;
    box.appendChild(hHead(tw('hy.h')));
    var by={}, ps=[]; rows.forEach(function(r){ if(!(r.p in by)){ by[r.p]=0; ps.push(r.p); } by[r.p]+=r.q; });
    var now=+klBits(new Date().toISOString()).month, y=String(klBits(new Date().toISOString()).year), n=[], max=0, said=[], ms=mon3();
    for(var i=1;i<=now;i++){ var k=y+'-'+('0'+i).slice(-2), v=rows.filter(function(r){ return r.m===k; }).length; n.push(v); if(v>max) max=v; said.push(ms[i-1]+' '+v); }
    var NS='http://www.w3.org/2000/svg', top=niceTop(max), fig=el('figure','amb-chart hyear');
    fig.setAttribute('aria-label',tw('hy.bars',{list:said.join(', ')}));
    fig.appendChild(el('figcaption','amb-chart__title',tw(rows.length===1?'hy.order1':'hy.orderN',{n:rows.length})));
    var plot=el('div','amb-chart__plot'), sc=el('ol','amb-chart__scale'); sc.setAttribute('aria-hidden','true');
    for(var t=4;t>=0;t--) sc.appendChild(el('li',null,String(top/4*t)));
    plot.appendChild(sc);
    var svg=document.createElementNS(NS,'svg'), g=document.createElementNS(NS,'g');
    svg.setAttribute('class','amb-chart__marks'); svg.setAttribute('viewBox','0 0 '+n.length+' '+top); svg.setAttribute('preserveAspectRatio','none'); svg.setAttribute('aria-hidden','true');
    g.setAttribute('transform','translate(0 '+top+') scale(1 -1)');
    n.forEach(function(v,i){ var r=document.createElementNS(NS,'rect'); r.setAttribute('class','amb-series-1'); r.setAttribute('x',String(i+0.2)); r.setAttribute('y','0');
      r.setAttribute('width','0.6'); r.setAttribute('height',String(v)); r.setAttribute('data-n',String(v)); g.appendChild(r); });
    svg.appendChild(g); plot.appendChild(svg);
    var ax=el('ol','amb-chart__axis'); ax.setAttribute('aria-hidden','true'); n.forEach(function(v,i){ ax.appendChild(el('li',null,ms[i])); }); plot.appendChild(ax);
    fig.appendChild(plot);
    var det=el('details','amb-chart__figures'), tb=el('table','amb-table'), hd=el('tr');
    det.appendChild(el('summary',null,tw('hy.figures')));
    hd.appendChild(el('th',null,tw('acct.month'))); hd.appendChild(el('th','is-num',tw('hy.col'))); hd.firstChild.scope='col'; hd.lastChild.scope='col';
    var th=el('thead'); th.appendChild(hd); tb.appendChild(th);
    var tbd=el('tbody'); n.forEach(function(v,i){ var r=el('tr'), c=el('th',null,ms[i]); c.scope='row'; r.appendChild(c); r.appendChild(el('td','is-num',String(v))); tbd.appendChild(r); });
    tb.appendChild(tbd); det.appendChild(tb); fig.appendChild(det);
    box.appendChild(fig);
    /* the units of each mark, a row each: two books' units are never summed */
    box.appendChild(hCard(ps.map(function(p){
      var b=hRow({tag:'li', attrs:{'data-year':p}, thumb:markThumb(p,'md'), title:bookTitle(p,+by[p].toFixed(2),'unit')});
      return b;
    })));
    return box;
  }
  /* a count beside a place is what waits there: the orders that need them. data-n: data-count is the owner's own */
  /* a tab's count, drawn from 1 to 99 and 99+ past it, hidden at nought; the reader hears it in the tab's name */
  function tabCount(c,n){
    var t=n>99?'99+':n?String(n):'', tab=c.closest('.amb-tab');
    if(c.textContent!==t) c.textContent=t; if(c.hidden!==!n) c.hidden=!n;
    if(tab){ var w=tab.getAttribute('data-word')||'', l=n?tw('place.count',{w:w,n:n}):w; if(tab.getAttribute('aria-label')!==l) tab.setAttribute('aria-label',l); }
  }
  function placeCounts(){
    var n=orders.filter(oNeeds).length;
    [].forEach.call(tabs.querySelectorAll('[data-n]'),function(c){ tabCount(c,c.getAttribute('data-n')==='order'?n:0); });
    cBar();
  }
  /* there are no bar chips, as on the owner's page: what waits is
   the tab counts (placeCounts). It has callers, so it stays, drawing nothing. */
  function cBar(){}
  /* their orders read again after a Place: their own read on a session, his route on Order as them */
  async function ordersAgain(){ if(act) return loadView(user); return loadOrders(); }
  async function loadOrders(){
    if(!session) return;
    var mine=ticket;
    var r=await api('/orders');
    if(mine!==ticket) return;
    if(r.status===401) return;   /* api() has said so in the bar */
    /* C14: a read that failed keeps the list as it last stood and says so; it is never an empty list */
    if(r.body.ok){ orders=r.body.orders||[]; claims=Array.isArray(r.body.claims)?r.body.claims:[]; ordersFailed=false; readAt=Date.now(); if('thread' in r.body&&!thTimer) thPut(r.body.thread); creditDraw(); bsBarDraw(); }
    else ordersFailed=true;
    /* a group order is read with the orders; a read that fails keeps the list as it stood, and says nothing: the card is an extra */
    var pr=await api('/pools');
    if(mine!==ticket) return;
    if(pr.body&&pr.body.ok&&Array.isArray(pr.body.pools)) pools=pr.body.pools;
  }
  /* A RE-READ PATCHES WHAT CHANGED AND NOTHING ELSE. Drawing the whole tab again, the order
   form and every order with it, would take the box being typed in and the caret with it on any poll bringing a change
   to any order (putting the words back still leaves a new element). So the orders are compared one by one,
   and only the rows and the parts of the open order that changed are drawn again. A return to the page and a lapse
   reopened come this way too; only an account that draws the form above differently draws the tab. */
  async function oReread(){
    var before={}, mine=ticket, was=JSON.stringify([claims,orders.map(oClaimed)]), thWas=JSON.stringify(thread), failedWas=ordersFailed, poolsWas=JSON.stringify(pools); orders.forEach(function(o){ before[o.id]=JSON.stringify(o); });
    await loadOrders();
    if(mine!==ticket) return;
    if(JSON.stringify(pools)!==poolsWas) drawHome();   /* a group order filled, joined or closed: Home says so on the poll */
    /* C14: the line and its Try again come and go with the list, and what the read brought may lift or set the hold */
    if(ordersFailed!==failedWas){ setHold(); drawOrder(); if(osh&&draft.step==='limit') sheetDraw(); return; }
    /* V5: a stage reached on the phone's clock (a page left open across midnight in Kuala Lumpur) reads as a change too */
    if(JSON.stringify([claims,orders.map(oClaimed)])!==was||formSig()!==drawnSig){ setHold(); drawPayHead(); }
    if(pOrder.querySelector('.olistcol')&&formSig()!==drawnSig){ drawOrder(); return; }
    var changed=orders.filter(function(o){ return before[o.id]!==JSON.stringify(o); }).map(function(o){ return o.id; }),
        gone=Object.keys(before).some(function(id){ return !oFind(id); });
    if(draft.oStale&&changed.indexOf(draft.oStale)<0) changed.push(draft.oStale);
    if(changed.length||gone){ oSync(changed); drawHome(); if(osh&&draft.step==='limit') sheetDraw(); }
    else if(JSON.stringify(thread)!==thWas) thAfter();   /* Step 7: a line on the thread, with no order moved */
  }
  async function loadCounterHours(){
    if(!session&&!act&&!view) return;
    var before=JSON.stringify([counterHours,hoursError]);
    try{
      var response=await fetch('/hours',{cache:'no-store',redirect:'manual'});
      if(response.type==='opaqueredirect'||!response.ok) throw new Error(tw('hours.unavailable'));
      var result=await response.json();
      if(!result||typeof result.open!=='boolean') throw new Error(tw('hours.unavailable'));
      counterHours=result; hoursError=false;
    }catch(error){ hoursError=true; }
    hereDraw();   /* AA10-KUL idea 4: the head of their messages reads the hours and his switch */
    if(before!==JSON.stringify([counterHours,hoursError])) todayDraw();
    if(before!==JSON.stringify([counterHours,hoursError])&&tab==='order'&&!view) drawOrder();
    /* a sheet opened before the hours arrived offers the windows they leave, now they are here */
    if(before!==JSON.stringify([counterHours,hoursError])&&osh&&draft.step==='form') sheetDraw();
  }
  var oDayWas=dayKey(new Date().toISOString());
  async function refresh(){
    if(document.hidden) return;   /* a hidden page reads nothing, the bulletin included; its return re-reads (reread) */
    await oReread(); await loadCounterHours();
    /* chat step 2a: the day turned, so an open order's thread says Yesterday where it said Today */
    var dk=dayKey(new Date().toISOString());
    if(dk!==oDayWas){ oDayWas=dk; [].forEach.call(pOrder.querySelectorAll('.oscreen[data-order]'),function(sc){ oPart(sc.getAttribute('data-order'),'thread'); }); }
    await stampRead();   /* R1: a statement or price list published since the page opened */
    if(++bullN%6===0) await bullRead();   /* the bulletin, once a minute on an open page */
  }
  /* ---- R1: AN OPEN PAGE FOLLOWS A PUBLISH. The poll reads GET /account/stamp, which answers only the moments
     and the verdict that tell the account moved (no figure, no ciphertext, no name). When that differs from the stamp the page opened
     with, and only when the page is idle, it re-opens the sealed documents as a return does (reread), keeping the place and the scroll.
     A Sheet open, a field focused or a line half typed holds it: stampWas stays, so the next poll asks again. The unchanged stamp
     reads nothing more. The stamp a body gives is the one the Worker's route gives, so the two are compared like for like. */
  var stampWas='', stampBusy=false;
  function stampOf(o){
    o=o||{};
    /* a statement built as it is read is level with a stamp and a day (seen), and one that is not says no seen, so it is asked again */
    return JSON.stringify((o.seen?['seen',o.seen]:[o.liveStatus||'', o.live&&o.live.at||'', o.live&&o.live.buildId||'']).concat([ o.prices&&o.prices.at||'', o.prices&&o.prices.digest||'',
      o.card&&o.card.at||'', o.issued||'', Array.isArray(o.off)?o.off.join(' '):'']));
  }
  function idleNow(){
    if([].some.call(document.querySelectorAll('[role=dialog][aria-modal=true]'),function(d){ return !d.hidden; })) return false;
    var f=document.activeElement;
    /* a field the door left focused when it was hidden holds nothing: a browser blurs it, and jsdom does not */
    if(f&&(/^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)||f.isContentEditable)&&!f.closest('[hidden]')) return false;
    return ![].some.call(document.querySelectorAll('textarea,input:not([type=hidden]):not([type=radio]):not([type=checkbox]):not([type=button]):not([type=submit])'),
      function(x){ return !!x.value&&!x.closest('[hidden]')&&!x.closest('.amb-stepper'); });   /* a size stepper always holds its figure, which is no half-typed line */
  }
  async function stampRead(){
    if(OWNER||!session||!curCk||!stampWas||rereading||stampBusy) return;
    stampBusy=true;
    try{
      var mine=ticket, r=await api('/account/stamp');
      if(mine!==ticket||!r.body||!r.body.ok) return;
      if(stampOf(r.body)===stampWas||!idleNow()) return;
      await reread();
    }catch(e){ /* the next poll asks again */ }
    finally{ stampBusy=false; }
  }

  /* ---- Step 7: THE ACCOUNT'S THREAD. One an account, beside the order threads: Home's card and a
     row on Account open it in a Sheet, so the places stay five. It comes with the orders on the page's poll, and is read
     every THREAD_POLL_MS while the Sheet is open and the page is showing, never while hidden. Their lines go as a line on an
     order goes: Sending, Sent, or Not sent with Tap to try again under the line's own id, and a refusal puts the words
     back in the box; his stand left, New until this device has shown them. Every line is text, never markup. His
     read-only view has no thread: he answers from his Chat. ---- */
  var TH_MS=__THPOLL__, thread={at:null,msgs:[]}, thOut=[], thTimer=null, thFrom=null, thFromId='hThread', thN=0, thWhy='', thSig='';
  var thSheetEl=document.getElementById('thSheet'), thLog=document.getElementById('thLog'),
      thBody=document.getElementById('thBody'), thForm=document.getElementById('thForm'), thIn=document.getElementById('thIn'), thSaid=document.getElementById('thSaid');
  /* their Announcements switch rides on the thread, so This device draws it again when it moves */
  function thPut(t){ var was=!!(thread&&thread.annOff); thread=t&&Array.isArray(t.msgs)?Object.assign({at:t.at||null,msgs:t.msgs},t.seen?{seen:t.seen}:{},t.annOff===true?{annOff:true}:{}):{at:null,msgs:[]}; if(was!==!!thread.annOff&&typeof drawDevice==='function') drawDevice(); }
  function thHis(){ var m=thread.msgs.filter(function(x){ return x.by==='desk'; }); return m.length?String(m[m.length-1].at||''):''; }
  /* the seen mark is this account's on this phone: an order's id is its own, but every account has a thread */
  function thKey(){ return 'thread:'+user; }
  function thWaiting(){ var l=thHis(); return !view&&!!session&&!!l&&l>(seenGet().o[thKey()]||''); }
  function thSeen(){ var l=thHis(); if(!l||view) return;
    /* chat step 2b: the book is told they have seen his lines, under an id the fixture of a practice account needs; the next read brings its mark */
    seenTell(thKey(),'/thread',{seen:true,rid:mintRid(),upto:'d:'+l},l,thread.seen&&thread.seen.customer,function(){});
    var s=seenGet(); if((s.o[thKey()]||'')>=l) return; s.o[thKey()]=l; seenPut(s); }
  function thSame(w){ return thread.msgs.filter(function(m){ return m.by==='customer'&&oWords(m.text)===w; }).length; }
  /* chat step 3: a photo has landed once a line names its id */
  function thLanded(){ for(var i=thOut.length-1;i>=0;i--) if(thOut[i].pic?picIn(thread,thOut[i].pic.id):thSame(thOut[i].w)>thOut[i].n){ if(thOut[i].pic) picLanded('thread',thOut[i]); thOut.splice(i,1); } return thOut; }
  /* the row that opens it, on Home and on Account: the last line, theirs or ours, and New on a reply; on Home a chevron stands where the day does */
  function thRow(home){
    var l=thread.msgs[thread.msgs.length-1], x=l?LINKS.plain(l.text||''):'', cutx=x.length>120?x.slice(0,117)+'...':x;
    var said=!l?tw('th.start'):l.by==='desk'?tw('hn.reply',{t:cutx}):tw('th.you',{t:cutx}), sub=el('span');
    if(thWaiting()){ sub.appendChild(el('span','amb-pos',tw('msg.new'))); sub.appendChild(document.createTextNode(', '+lcFirst(said))); } else sub.textContent=said;
    var th=el('span','amb-thumb'); th.setAttribute('aria-hidden','true'); th.appendChild(ambIcon('people'));
    var b=hRow({attrs:{'data-thread':'1'}, thumb:th, title:tw('th.row'), sub:sub, age:l&&!home?oDay(l.at):''});
    b.addEventListener('click',function(){ thOpen(b); });
    return b;
  }
  function homeThread(){ var box=el('div'); if(!session||view) return box; box.appendChild(el('h2','amb-vh',tw('th.h'))); box.appendChild(hCard([hGo(thRow(true))])); return box; }
  /* Home's card and Account's row alone, as drawHome draws them, for a change to the thread and nothing else */
  function thHome(){ homePart('hThread',homeThread()); thDraw(); cBar(); }
  /* COUNTER BATCH A: THE GLANCE at the head of Account. To pay now, the same figure Home's tile shows, with when
     it is due and a link to the order it is for; the thread, with a reply waiting said; the statement, up to date as at its moment. Nothing in it
     names a code: the account is theirs by its username alone. Drawn with Home and with To pay now, replaced only when it reads differently. */
  function glanceItem(href,cls,label,value,note,go){
    var a=el(href?'a':'div','amb-setting');
    if(href){ a.href=href; a.addEventListener('click',function(ev){ ev.preventDefault(); go(a); }); }
    a.appendChild(el('span','amb-setting__name',label));
    var v=el('span','amb-setting__value'+(cls?' amb-neg':''),value);
    if(note){ v.appendChild(document.createTextNode(' ')); v.appendChild(el('span','amb-setting__sub',note)); }   /* its own line under the value */
    a.appendChild(v); if(href) a.appendChild(ambIcon('next','amb-icon--sm'));
    return a;
  }
  function acctGlance(){
    var box=el('div'); if(!session||view||!bundle) return box;
    box.className='amb-settings aglance'; var gl=el('ul','amb-settings__list'); box.appendChild(gl);
    function gadd(n){ var li=el('li'); li.appendChild(n); gl.appendChild(li); }
    /* whose account it is, said here once and on no other place */
    var wh=glanceItem('','',tw('who.lead'),user,''); wh.setAttribute('data-glance','who'); wh.lastChild.classList.add('mono');
    if(!staleNow()&&!liveBad()){
      var L=nowOf(), tot=invTotal(L), due=tot>0.004, first=L.filter(function(x){ return x.o; })[0];
      var it=glanceItem(due&&first?'#o='+encodeURIComponent(first.o.id):'',due?'due':'',tw('pay.now'),rm(tot),
        due?invWhen(first||L[0],false):tw('pay.nothing'),function(){ oOpen(first.o.id); });
      it.setAttribute('data-glance','owed'); gadd(it);
    }
    var n=thread.msgs.length, th=glanceItem('#thread','',tw('th.row'),thWaiting()?tw('gl.reply'):n?tw(n===1?'gl.line1':'gl.lineN',{n:n}):tw('gl.noLine'),'',function(a){ thOpen(a); });
    th.setAttribute('data-glance','thread'); gadd(th);
    var bad=liveBad(), lv=bundle.statements.filter(function(s){ return s.live; })[0];
    if(lv||bad){
      var st=glanceItem(bad?'':'#account','',tw('gl.stmt'),tw(bad?(bad==='acct.updating'?'gl.updating':'gl.unread'):'gl.upToDate'),!bad&&liveAt?tw('gl.asAt',{d:Dd(stamp,liveAt)}):'',
        function(){ var o=document.getElementById('out'); if(o) try{ o.scrollIntoView({block:'start'}); }catch(e){} });
      st.setAttribute('data-glance','stmt'); gadd(st);
    }
    gadd(wh);
    return box;
  }
  function glanceDraw(){ var a=document.getElementById('aGlance'); if(!a) return; var n=acctGlance(); n.id='aGlance'; if(a.outerHTML!==n.outerHTML) a.replaceWith(n); }
  /* Account's row, drawn with Home: replaced only when it reads differently, so a tap is never lost to a redraw */
  function thDraw(){
    /* the glance's Messages row is Account's one way to the thread, so the thread row stands nowhere else on Account */
    glanceDraw();
  }
  function thEnd(){ if(thBody) thBody.scrollTop=thBody.scrollHeight; }
  /* the lines, drawn again only when they read differently; a reader at the foot is kept at the foot */
  function thLines(force){
    if(!thLog) return;
    /* today's day is read too, so Today turns to Yesterday at the first draw after midnight (chat step 2a) */
    var out=thLanded(), since=draft.thSince, sig=JSON.stringify([thread.msgs,thread.seen&&thread.seen.desk||'',out.map(function(x){ return [x.t,x.state,x.why,x.re&&x.re.id,x.pic?x.pic.id:'']; }),thWhy,since,dayKey(new Date().toISOString()),draft.delArm&&draft.delArm.conv==='thread'?draft.delArm.lid:'']);
    if(!force&&sig===thSig) return;
    thSig=sig;
    var foot=!thBody||thBody.scrollHeight-thBody.scrollTop-thBody.clientHeight<48, kf=lineFocus(thLog), items=[];
    thLog.textContent='';
    if(!thread.msgs.length&&!out.length) thLog.appendChild(el('li','amb-muted thempty',tw('th.empty')));
    thread.msgs.forEach(function(m,i){
      var his=m.by==='desk';
      items.push({at:m.at, li:bubble(his?'theirs':'mine',m.text||'',metaOf(m),his?'':seenBy(thread,'desk',m),his&&typeof since==='string'&&String(m.at)>since,picLn({m:m, conv:'thread', i:i, to:quoteTo(thread.msgs,i,'thread')},m))});
    });
    out.forEach(function(x){
      var b=bubble('mine',x.t,tw('msg.you',{t:Dd(clock,x.at)}),x.state,false,x.pic?{pic:x.pic, at:x.at}:{re:x.re});
      if(x.state==='failed'){
        if(x.why){ var y=el('p','amb-msg__meta',x.why); y.setAttribute('role','status'); b.appendChild(y); }
        var r=el('button','amb-pill amb-pill--sm amb-pill--quiet',tw('msg.retry')); r.type='button';
        r.addEventListener('click',function(){ thSend(x); });
        b.querySelector('.amb-msg__meta').appendChild(r);
      }
      items.push({at:x.at, li:b});
    });
    withDays([],items).forEach(function(n){ thLog.appendChild(n); });
    lineRefocus(thLog,kf);
    if(thWhy){ var w=el('li','amb-muted',thWhy); w.setAttribute('role','status'); thLog.appendChild(w); }
    if(force||foot) thEnd();
  }
  function thSay(t){ if(thSaid){ thSaid.textContent=t||''; thSaid.hidden=!t; } }
  /* chat step 2a: the line a reply on the thread answers, first in its box */
  /* chat step 2c: or the line of mine an edit changes, its cancel saying so */
  /* chat step 3: or the photo ready, its picture first in the line and its circle taking it away */
  function thRefDraw(){ var p=document.getElementById('thRef'), t=document.getElementById('thRefT'), x=document.getElementById('thRefX'), pr=picReadyOf('thread'), ph=!draft.thEdit&&pr&&(pr.url||pr.file)?pr:null, r=draft.thEdit||draft.thRe; if(!p||!t) return;
    /* chat step 5: or an album's row of photos ready, drawn again whole; or a PDF's tile */
    var im=p.querySelector(':scope > .amb-compose__ref-pic, :scope > .amb-compose__ref-pics, :scope > .amb-compose__ref-file, :scope > .amb-compose__ref-play'); if(im) im.remove();
    if(ph){ p.insertBefore(picReadyPics(ph),p.firstChild); picReadyWords(t,ph); }
    else if(r) refFill(t,r); else t.textContent='';
    p.hidden=!ph&&!r;
    if(x) x.setAttribute('aria-label',tw(draft.thEdit?'msg.editCancel':ph?(ph.voice?'msg.voiceDrop':ph.file?'msg.fileDrop':ph.album?'msg.picsDrop':'msg.picDrop'):'msg.reCancel'));
    thPicDraw(); }
  /* the circle that adds a photo: shown while his key is filed and no edit is open, still while one is being sealed */
  /* chat step 5 (files both ways): the circle that attaches, its menu of Photos and PDF, shown and stilled together */
  function thPicDraw(){ var b=document.getElementById('thPic'), at=document.getElementById('thPicAt'), pr=picReadyOf('thread'); if(!b) return; b.hidden=!SLIPKEY||!!draft.thEdit; if(at) at.hidden=b.hidden; b.disabled=!!(pr&&pr.busy); voiceSwap('thread'); }
  function thOpen(from){
    if(!thSheetEl||!session||view) return;
    thFrom=from||null; thFromId=from&&from.closest&&from.closest('#aGlance')?'aGlance':'hThread'; draft.thSince=seenGet().o[thKey()]||'';
    bkOpen('th',thClose);
    sheetUp(thSheetEl); behind();
    try{ thSheetEl.focus(); }catch(e){}
    if(draft.thDraft&&!thIn.value) thIn.value=draft.thDraft;
    slipKeyLoad(); thRefDraw(); hereDraw(); thLines(true); thSeen(); thHome();
    if(thTimer) clearInterval(thTimer);
    thTimer=setInterval(thRead,TH_MS);
    thRead();
  }
  function thClose(){
    if(thTimer){ clearInterval(thTimer); thTimer=null; }
    if(vrec&&vrec.conv==='thread') voiceStop(true);   /* chat step 5: a recording on the thread stops with its sheet, kept ready in its box, as Stop does */
    if(!thSheetEl||thSheetEl.hidden) return;
    if(vplay&&thSheetEl.querySelector('[data-voice="'+vplay.key+'"]')) voiceHush();   /* and a note playing from it stops */
    sheetDown(thSheetEl); behind(); bkDrop('th'); thSay('');
    focusBack(thFrom,function(){ return (document.getElementById(thFromId)||document).querySelector('.throw, [data-glance="thread"]'); });
  }
  /* read only while the Sheet is open and the page is showing; a read that a later one overtook is let go */
  async function thRead(){
    if(document.hidden||!session||!thSheetEl||thSheetEl.hidden) return;
    var mine=ticket, n=++thN, r=await api('/thread');
    if(mine!==ticket||n!==thN) return;
    var was=JSON.stringify([thread,thWhy]);
    if(r.body&&r.body.ok){ thPut(r.body.thread); thWhy=''; } else if(r.status!==401) thWhy=tw('th.unread');
    if(JSON.stringify([thread,thWhy])!==was) thAfter();
  }
  function thAfter(){ thLines(); if(thSheetEl&&!thSheetEl.hidden) thSeen(); thHome(); }
  async function thSend(x){
    var mine=ticket; x.state='sending'; x.why=''; thLines(); thEnd();
    thN++;   /* a read already on its way holds the thread from before this line */
    var r=await api('/thread',x.pic?picBody(x):x.re?{text:x.t,rid:x.rid,re:x.re.id}:{text:x.t,rid:x.rid});
    if(mine!==ticket) return;
    if(r.body&&r.body.ok){
      if(x.pic) picKeep(x.pic);
      thPut(r.body.thread); var i=thOut.indexOf(x); if(i>=0) thOut.splice(i,1); thAfter(); thEnd();
      /* chat step 3: the words typed with a photo go after it, as the next line */
      if(x.pic&&x.then){ var wd=oWords(x.then), y={t:x.then, w:wd, n:thSame(wd)+thOut.filter(function(z){ return z.w===wd; }).length, at:new Date().toISOString(), state:'sending', rid:mintRid(), why:'', re:null}; x.then=''; thOut.push(y); thSend(y); }
      return;
    }
    /* chat step 3: a read found the photo landed while this send was out, so nothing is Not sent: the words typed with it go back in the box */
    if(x.pic&&thOut.indexOf(x)<0){ x.state='failed'; picLanded('thread',x); return; }
    var why=r.body&&r.body.lost?tw('x.checkConn'):wErr(r.body,'msg.notSent');
    /* refused, it will be refused again (their twenty today, a lapsed session): the words go back in the box; a photo's are the words typed with it, never the word Photo */
    if(r.status&&r.status<500){ var j=thOut.indexOf(x); if(j>=0) thOut.splice(j,1); var back=x.pic?String(x.then||''):x.t; x.then=''; if(back){ thIn.value=thIn.value?back+' '+thIn.value:back; draft.thDraft=thIn.value; } if(x.re&&!(r.body&&r.body.code==='reBad')&&!draft.thRe&&!draft.thEdit){ draft.thRe=x.re; thRefDraw(); } if(picBack('thread',x,r.body&&r.body.code)) thRefDraw(); thSay(why); thLines(); return; }
    x.state='failed'; x.why=why; thLines();
  }
  if(thSheetEl){
    document.getElementById('thX').addEventListener('click', thClose);
    sheetWire(thSheetEl,function(){ thClose(); });
    /* an Escape that shut an open line (ambient.js, which runs first) leaves the sheet open */
    document.addEventListener('keydown', function(ev){ if(ev.key==='Escape'&&!ev.defaultPrevented) thClose(); });
    LINKS.hold(thIn,200);
    thIn.addEventListener('input', function(){ draft.thDraft=thIn.value; if(thIn.value.trim()) typingTell('thread'); });
    /* chat step 5: the circle that records, in Send's place while the box holds nothing to send, and its recording line */
    voiceAdd('thread',thIn,thForm.querySelector('button[type="submit"]'));
    var thRefX=document.getElementById('thRefX');
    if(thRefX) thRefX.addEventListener('click', function(){ var pr=picReadyOf('thread'); if(draft.thEdit) editCancel('thread'); else if(pr&&(pr.url||pr.file)){ picDrop('thread'); if(pr.voice&&voiceFocus('thread','button[data-voice-mic]')) return; } else { draft.thRe=null; thRefDraw(); } try{ thIn.focus(); }catch(e){} });
    /* chat step 3: the circle opens the phone's own picker; the picture chosen is sealed and stands ready in the reply line */
    /* chat step 5 (files both ways): the circle opens its menu (ambient.js); Photos opens the phone's picker of pictures, PDF its picker of files */
    var thPicIn=document.getElementById('thPicIn'), thDocIn=document.getElementById('thDocIn'), thAttachPic=document.getElementById('thAttachPic'), thAttachDoc=document.getElementById('thAttachDoc');
    if(thAttachPic&&thPicIn){ thAttachPic.addEventListener('click', function(){ thPicIn.value=''; thPicIn.click(); }); thPicIn.addEventListener('change', function(){ picPick('thread',thPicIn.files); }); }
    if(thAttachDoc&&thDocIn){ thAttachDoc.addEventListener('click', function(){ thDocIn.value=''; thDocIn.click(); }); thDocIn.addEventListener('change', function(){ docPick('thread',thDocIn.files&&thDocIn.files[0]); }); }
    thForm.addEventListener('submit', function(ev){
      ev.preventDefault();
      var t=String(thIn.value||'').trim(), pr1=picReadyOf('thread');
      if(pr1&&pr1.busy) return;
      if(!t&&!(pr1&&pr1.id)) return;
      thSay('');
      /* chat step 2c: an edit goes as itself, never as a new line */
      if(draft.thEdit){ if(!t) return; var ed=draft.thEdit; draft.thEdit=null; thIn.value=''; draft.thDraft=''; thRefDraw(); editSend('thread',ed,t); return; }
      /* chat step 3: a photo ready goes first, a line of its own; the words go after it once it lands */
      if(pr1&&pr1.id){ delete draft.picReady.thread; var px={t:picT(pr1), w:'', n:0, at:new Date().toISOString(), state:'sending', rid:mintRid(), why:'', re:null, pic:pr1, then:t}; thOut.push(px); thIn.value=''; draft.thDraft=''; draft.thRe=null; thRefDraw(); thSend(px); return; }
      var w=oWords(t), x={t:t, w:w, n:thSame(w)+thOut.filter(function(y){ return y.w===w; }).length, at:new Date().toISOString(), state:'sending', rid:mintRid(), why:'', re:draft.thRe||null};
      thOut.push(x); thIn.value=''; draft.thDraft=''; draft.thRe=null; thRefDraw();
      thSend(x);
    });
  }
  /* a banner of his line on the thread opens it (#thread), once they are in */
  var wantThread=location.hash==='#thread';
  function thWanted(){
    if(!wantThread||view||!session||!lapse.hidden) return;
    wantThread=false;
    try{ if(location.hash==='#thread') history.replaceState(history.state,'',location.pathname+location.search); }catch(e){}
    if(thSheetEl&&thSheetEl.hidden) thOpen(null); else thRead();
  }

  /* PRICE BAND V3: the reminder's banner (Time for more?) opens Order at their usual, once they are in; never on his view, never where nothing
     can be ordered from here (the overdue gate). The usual is oUsual's, the size they order most, which Order's stepper already tags. */
  var wantAgain=location.hash==='#again';
  function againWanted(){
    if(!wantAgain||view||!session||!lapse.hidden) return;
    wantAgain=false;
    try{ if(location.hash==='#again') history.replaceState(history.state,'',location.pathname+location.search); }catch(e){}
    if(ro()||hold||hidePrices) return;
    var U=oUsual(); goOrder(U?U.product:'',U?+U.q:null);
  }
  /* S12 12.2: A BANNER'S TAP OPENS ITS ORDER. The service worker opens the Counter at #o=<id>, or tells a
     page already open, which re-reads first: focusing it alone showed whatever it drew last. The order opens
     on the next draw that has it, which for a closed page is the one after signing in; one that is not
     among their orders is let go. Never on his read-only view. */
  /* #o=<id>/<part> opens the order at that part of its screen (stmt/sw.js PART_OF), scrolled clear of the bar;
     a part not drawn on it leaves the order at its top */
  var O_PARTS=['thread','rate','price','money'];
  function orderIn(h){ var m=/^#o=([0-9]{14}-[a-z0-9]{1,8})(?:[/]([a-z]{1,8}))?$/.exec(h||''); return m&&(!m[2]||O_PARTS.indexOf(m[2])>=0)?m[1]:''; }
  function partIn(h){ var m=/^#o=[0-9]{14}-[a-z0-9]{1,8}[/]([a-z]{1,8})$/.exec(h||''); return m&&O_PARTS.indexOf(m[1])>=0?m[1]:''; }
  var wantOrder=orderIn(location.hash), wantPart=partIn(location.hash);
  function openWanted(){
    /* a lapsed session keeps the order for the sign-in after Continue: a banner comes hours after the fifteen
       minutes, and spending it on the list drawn last showed the order stale, then lost it at the door */
    if(!wantOrder||view||!session||!lapse.hidden) return;
    var id=wantOrder, at=wantPart;
    wantOrder=''; wantPart='';
    try{ if(location.hash) history.replaceState(history.state,'',location.pathname+location.search); }catch(e){}
    if(!oFind(id)) return;
    oOpen(id);
    var pn=at&&pOrder.querySelector('.oscreen[data-order="'+id+'"] > [data-part="'+at+'"]'), ln=pn&&at==='thread'?pn.querySelector('.amb-thread > :last-child'):null;
    if(ln){ try{ ln.scrollIntoView({block:'center'}); }catch(e){} }   /* his line: the newest line in view, not the thread's first (Fable's plan check) */
    else if(pn&&!pn.hidden) scrollClear(pn);
  }
  try{
    if(!OWNER&&'serviceWorker' in navigator&&navigator.serviceWorker.addEventListener)
      navigator.serviceWorker.addEventListener('message', async function(ev){
        var d=ev&&ev.data;
        if(!d||d.salt!=='news') return;
        wantOrder=orderIn('#o='+(d.order||'')); wantPart=wantOrder&&O_PARTS.indexOf(d.at)>=0?d.at:'';
        if(d.again===true) wantAgain=true;   /* the reminder opens Order */
        if(d.thread===true) wantThread=true;   /* Step 7: his line on the thread opens the thread */
        if(!session) return;   /* at the door: it opens once they are in */
        var mine=ticket;
        await oReread();
        if(mine!==ticket) return;
        openWanted();
        thWanted();
        againWanted();
      });
  }catch(e){ /* a browser that will not listen still opens the page */ }

  /* settles only as a refusal: when the worker this registration is installing goes redundant, or has not started in 15 s */
  function swDead(made){
    return new Promise(function(_, fail){
      var w=made&&(made.installing||made.waiting);
      if(!w||!w.addEventListener) return;
      var t=setTimeout(function(){ fail(new Error()); }, 15000);
      w.addEventListener('statechange', function(){
        if(w.state==='activated') clearTimeout(t);
        else if(w.state==='redundant'){ clearTimeout(t); fail(new Error()); }
      });
    });
  }
  /* the site's key as last read, so a tap on a site read as having none is not asked for (its answer would be spent for
     nothing, and a Block given then stays) */
  var pushKeyNow=null;
  /* a subscription made with a key the site no longer publishes cannot be subscribed over (the browser refuses), and
     every wake to it is refused; it is dropped, on the site first, and made again. One whose key cannot be read is taken for the same */
  function pushSame(sub,key){
    try{ var a=sub&&sub.options&&sub.options.applicationServerKey; if(!a) return true; var x=new Uint8Array(a);
      if(x.length!==key.length) return false; for(var i=0;i<x.length;i++) if(x[i]!==key[i]) return false; return true; }catch(e){ return true; }
  }
  async function subscribePush(){
    var mine=ticket;
    draft.pushNote='';   /* S9 fix: a refusal from before is not this try's */
    try{
      /* THE ASK COMES FIRST. Registering a service worker before it means a browser that
       refuses the registration never gets as far as the question, which only a tap puts, so
       that silence would waste the one tap. Nothing is installed on a phone whose reader says no.
       And before /push/key too, in the tap's own moment: a Chromium browser (Samsung
       Internet among them) may refuse, unseen, a question put once that moment has passed */
      if(pushKeyNow&&(!pushKeyNow.key||!pushKeyNow.configured)&&Notification.permission!=='granted'){
        /* read again behind the answer, so a key set up since is the next tap's */
        fetch('/push/key',{cache:'no-store'}).then(function(r){ return r.json(); }).then(function(j){ pushKeyNow=j||{}; }).catch(function(){ pushKeyNow=null; });
        draft.pushNote=Wk('push.siteOff'); drawOrder(); return;
      }
      var asked=Promise.resolve(Notification.permission==='granted'?'granted':Notification.requestPermission());
      var k=await (await fetch('/push/key',{cache:'no-store'})).json();
      pushKeyNow=k||{};
      if(!k.key||!k.configured){ draft.pushNote=Wk('push.siteOff'); drawOrder(); return; }
      var perm=await asked;
      /* a refusal says where this device and browser keep the switch (the device engine's way, nfy.<code>) */
      if(perm!=='granted'){ draft.pushNote=perm==='denied'?function(){ return tw('push.denied')+' '+tw('nfy.'+DEVICE.notifyWay(DEVD),{browser:tw('br.'+DEVD.browser)}); }:Wk('push.denied'); drawOrder(); return; }
      var made=await navigator.serviceWorker.register('/sw.js?u='+encodeURIComponent(user));
      /* a registration is not yet an active worker, and Chromium refuses to subscribe
       until there is one ("no active Service Worker"); ready resolves once there is.
       ready never settles when the worker fails its install and goes redundant, which would hold the bell
       and the switch for good; that worker, or a wait past 15 s, is a refusal and frees them */
      var reg=await Promise.race([navigator.serviceWorker.ready, swDead(made)]);
      if(mine!==ticket) return;
      var raw=atob(k.key.replace(/-/g,'+').replace(/_/g,'/')), key=new Uint8Array(raw.length);
      for(var i=0;i<raw.length;i++) key[i]=raw.charCodeAt(i);
      var had=reg.pushManager.getSubscription?await reg.pushManager.getSubscription():null;
      if(had&&!pushSame(had,key)){ try{ await api('/push/unsubscribe',{endpoint:had.endpoint}); }catch(e){} await had.unsubscribe(); }
      var sub=await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:key});
      if(mine!==ticket) return;
      /* S12 12.1: and its two keys, so a wake can say what kind of news it is in words only this phone can read */
      var j=sub.toJSON?sub.toJSON():null;
      var r=await api('/push/subscribe',{endpoint:sub.endpoint, keys:j&&j.keys?{p256dh:j.keys.p256dh, auth:j.keys.auth}:null});
      if(mine!==ticket) return;
      if(r.body.ok){ draft.pushed=true; draft.pushDone=true; pushOffSet(false); } else { var rb=r.body; draft.pushNote=function(){ return wErr(rb,'push.notRecorded'); }; }
    }catch(e){ draft.pushNote=DEVICE.notifyFail(DEVD)?Wk('nfy.'+DEVICE.notifyFail(DEVD)):Wk('push.fail'); }   /* Brave on a computer says why */
    drawOrder();
  }

  document.getElementById('f').addEventListener('submit', async function(ev){
    ev.preventDefault();
    var u=norm(un.value), pass=OWNER?pw.value.trim():canonPass(pw.value);
    /* Order for them's wish is taken by this open alone, so one refused leaves nothing for the next at the door */
    var acting=actWant, said=actMsg; actWant=false; actMsg=null;
    var bad=function(f,t){ say(t,'bad'); f.setAttribute('aria-invalid','true'); var box=f.closest('.amb-field'); if(box) box.classList.add('is-error'); try{ f.focus(); }catch(e){} };
    if(!OWNER&&unfit(un.value,8,'username')){ bad(un,unfit(un.value,8,'username')); return; }
    if(!u){ bad(un,tw('door.needUn')); return; }
    if(!pass){ bad(pw,tw('door.needPw')); return; }
    if(!OWNER&&unfit(pass,16,'password')){ bad(pw,unfit(pass,16,'password')); return; }
    un.value=u;
    var mine=++ticket;
    var stale=function(){ return mine!==ticket; };
    var done=function(){ if(!stale()){ busy=false; go.disabled=false; } };
    busy=true; go.disabled=true; again(false); say(tw('door.checking'),'wait');
    var r, body;
    /* the one field carries either secret: the Worker says which it matched, and the page
       unwraps with the matching wrap. A customer never knows there is a second one. */
    try{
      r=await fetch('/open', {method:'POST',
        headers:CAN, body:JSON.stringify(OWNER?{u:u, password:pass, master:pass}:{u:u, password:pass})});
    }catch(e){ if(stale())return; done(); say(tw('door.offline'),'bad'); return; }
    /* C16: an answer that came back is not No connection, whatever its body */
    try{ body=await r.json(); }catch(e){ body=null; }
    /* a body that will not read is the site busy on a 5xx or a 2xx; any other status keeps the door's own words */
    body=busyOr(r.status,body)||(r.status>=500||r.ok?{ok:false, said:'x.busy'}:{ok:false});
    if(stale()) return;
    if(!r.ok||!body.ok){
      done();
      if(maintBack(body)){ say(''); return; }   /* refused for his maintenance switch: the notice stands at the door */
      /* S13: the Worker's refusal worded from its code, its English standing for a code this page does not know */
      say(wErr(body,r.status===429?'door.tooMany':'e.refused'),'bad');
      return;
    }
    say(tw('x.opening'),'wait');
    var w=body.byMaster?body.wrapMaster:body.wrap;
    if(!w){
      done();
      say(tw(body.byMaster?'door.noMaster':'door.noKey'),'bad');
      return;
    }
    var ck, b;
    try{ ck=await unwrap(pass, w); b=JSON.parse(await open(ck, body.env)); }
    catch(e){ if(stale())return; done(); say(tw('door.noOpen'),'bad'); return; }
    if(stale()) return;
    /* an empty bundle is a new account, not a fault: pickStmt says so */
    if(!b||!b.statements){ done(); say(tw('door.noRead'),'bad'); return; }
    var x=await openBeside(body, ck, b);
    if(stale()) return;
    /* remembered only on a customer's own sign-in, and only when asked. The owner's route
       opens accounts with the master and must leave nothing behind on his phone. S3 3.8: over another
       remembered account, only when that is said yes to. */
    var rem=document.getElementById('rem');
    var keep=!OWNER&&!!rem&&rem.checked&&(await askReplace(go, u));
    if(stale()) return;
    done();
    /* used, so it goes: a phone that lapses later opens the signed-out Sheet with the username, never the password */
    pw.value=''; eyeShut(pw);
    actWant=acting; actMsg=said;
    enter(u, body, b, x, ck, awayLocked||!!(outSheet&&!outSheet.hidden));
    if(!(await follow(stale))) return;
    if(act&&actMsg) msgOpen();
    if(keep) await remember(u, ck);
    await pkAttach(u, ck);   /* Step 6: the password once, after Open with a passkey found nothing on this device */
    /* the lock is offered (his door offers it on its own way to /all, adminGo) */
    if(adminLater){ adminLater=false; adminGo(); } else if(!ADMIN) await faceOffer();
    askPush();
  });

  /* ---- ON THE WAY IN, NOTHING IS ASKED -----------------------------------
   Asked on the way in, a phone that answers never sees the question again, and a remembered phone would be asked on load
   with nothing tapped. The ask is the bell's, from a tap, on every view of the saved app until notifications
   are on. What stays here is the phone already on, filed again below. The owner's route never asks: those are not
   the owner's phones. */
  function askPush(){
    if(OWNER||!session) return;
    /* every way in ends here, the lock offered already: the account's theme is read, and asked for where it has none. Never on his door, which goes on to /all */
    if(THEME&&!ADMIN) THEME.settle(user);
    try{
      var can=('serviceWorker' in navigator)&&('PushManager' in window)&&('Notification' in window);
      if(!can) return;
      /* S1 1.43: a phone already subscribed says On, where the pane read this page's own memory,
         which every sign-in empties. ON IS WHAT THE SITE HOLDS: with the answer already yes this subscribes again,
         which asks nothing and hands back the phone's own subscription, and names it to the site, so a phone that
         logged out is woken again and a record the site lost is put back; On is said only once the site has it. */
      /* S7 7.3: unless this device was turned off in Account, which a Turn on undoes */
      /* and not where the bell's tap has just done it, or is doing it, while they were still on the way in: the phone was filed twice */
      if(Notification.permission==='granted'&&!pushOff()&&!bellBusy&&!draft.pushed) subscribePush().then(drawDevice);
    }catch(e){ /* a browser that refuses to be asked is not a fault */ }
  }

  /* ---- OPENING A REMEMBERED DEVICE -----------------------------------------------------
     The token names the record and brings back the wrap; the key beside it in this browser opens
     it. A refusal, a stale token or a record that has gone simply falls through to the door. */
  var remAgain=document.getElementById('remAgain');
  function again(on){ if(remAgain) remAgain.hidden=!on; }
  async function openRemembered(keep){
    var rec=remGet();
    if(!rec||!rec.t||!rec.k||OWNER) return false;
    if(!keep) again(false);
    /* S3 3.5: reopening a lapse runs under the flow that met it, so it takes no ticket of its own and says nothing */
    var mine=keep?ticket:++ticket, stale=function(){ return mine!==ticket; };
    if(!keep) say(tw('x.opening'),'wait');
    var r, body;
    try{
      r=await fetch('/remember/open', {method:'POST', headers:CAN,
        body:JSON.stringify({token:rec.t})});
      body=await r.json();
    }catch(e){ if(!stale()&&!keep){ say(tw('door.kept'),'bad'); again(true); } return false; }
    if(stale()) return false;
    /* S1 1.41: ONLY THE DOOR'S REFUSAL FORGETS THIS PHONE. A server fault forgot it too, so one
       bad minute on the site signed every returning phone out for good; that, and a dropped connection,
       now keep it and say so. */
    if(maintBack(body)){ if(!keep) say(''); return false; }   /* his maintenance switch: this phone stays remembered, the notice stands at the door */
    if(r.status===401){ remClear(); if(!keep) say(''); return false; }
    if(!r.ok||!body.ok){ if(!keep){ say(tw('door.kept'),'bad'); again(true); } return false; }
    var ck, b;
    try{
      ck=await unwrapUnder(b64d(rec.k), body.wrap);
      b=JSON.parse(await open(ck, body.env));
    }catch(e){ remClear(); if(!keep) say(''); return false; }
    if(stale()) return false;
    var x=await openBeside(body, ck, b);
    if(stale()) return false;
    enter(body.u, body, b, x, ck, keep);
    /* a reopen hands the session back to the request that met the lapse, which repeats itself; the poll resumes */
    if(keep){ if(!poll) poll=setInterval(refresh, POLL_MS); liveStart(); return true; }
    if(!(await follow(stale))) return true;
    askPush();
    return true;
  }

  /* ---- THE PAGE RE-READS ON EVERY RETURN (S3 3.5) ------------------------------------------------------
     A saved app has no reload, so coming back to the page (shown again, or restored from the back-forward cache)
     reads the sealed documents and the orders afresh on the session, with the key it was opened with, keeping
     what the customer was doing. A session that lapsed meanwhile reopens itself on the way, in api(). */
  var rereading=false;
  async function reread(){
    if(OWNER||!session||!curCk||rereading) return;
    rereading=true;
    try{
      var mine=ticket, ck=curCk;
      var r=await api('/account');
      if(mine!==ticket||!r.body.ok||!r.body.env) return;
      var b=JSON.parse(await open(ck, r.body.env));
      var x=await openBeside(r.body, ck, b);
      if(mine!==ticket) return;
      enter(user, {session:session}, b, x, ck, true);
      /* S5 5.5: patched, so the order open and a line half typed in it survive the return */
      await oReread();
    }catch(e){ /* what is on screen stays, and the next return tries again */ }
    finally{ rereading=false; }
  }
  /* A LOCKED PHONE AWAY FIVE MINUTES OR MORE IS LOCKED AGAIN ON ITS RETURN. The session goes
     from the page, the account is put out of sight and the door asks for the face or the finger; what they were doing is kept, so the same
     account let back in (enter, keep) is where it was. A phone with no passkey re-reads as before. */
  var LOCK_AWAY=300000, awayAt=0, awayLocked=false;
  function awayDue(){ return !OWNER&&!!session&&pkLockFor(user)&&awayAt>0&&Date.now()-awayAt>=LOCK_AWAY; }
  function relock(){
    awayAt=0;
    if(osh&&!view&&(draft.step==='form'||draft.step==='check'||draft.step==='ask')) draft.sheetBack=true;
    ticket++; busy=false; go.disabled=false;
    if(poll){ clearInterval(poll); poll=null; }
    liveStop();
    ynShut(true); faceClose(); sheetClose(); closePay(true); closeDevSheet(); fsClose(); thClose();
    session=''; curCk=null; awayLocked=true;
    pkJust=null;   /* the passkey used before the lock is read again at the next sign-in (pkGone) */
    tabs.hidden=true; barw.hidden=true; lapse.hidden=true; closeSignedOut(true);
    if(opening) opening.hidden=true;
    gate.hidden=false;
    lockDoor(pkLockAny());
    pkPrime();
  }
  document.addEventListener('visibilitychange', function(){
    if(document.visibilityState!=='visible'){ awayAt=Date.now(); return; }
    if(awayDue()){ relock(); return; }
    awayAt=0; reread();
  });
  window.addEventListener('pageshow', function(ev){ if(!ev||!ev.persisted) return; if(awayDue()){ relock(); return; } reread(); });
  if(remAgain) remAgain.addEventListener('click', async function(){
    if(busy) return;
    again(false); say('');
    if(opening){ gate.hidden=true; opening.hidden=false; }
    if((await openRemembered())||session) return;
    if(opening) opening.hidden=true;
    gate.hidden=false;
  });
  /* ---- ONE WAY IN ----------------------------------------------------------
     The password, a remembered phone and the link all hand back the same record: these open it with the
     content key and put the account on screen, so the roads cannot drift apart. openBeside opens what sits
     beside the statement, enter draws the account, and follow starts its orders. */
  /* not "unseal": stmt/owner.js declares that name, and spliced in after this, its declaration would win here */
  async function openBeside(body, ck, b){
    var x={assoc:body.assoc===true, admin:(body.admin===1||body.admin===2)?body.admin:0, adminName:body.adminLabel||'', card:null, prices:null};
    if(Array.isArray(body.off)) offBooks=body.off;
    stampWas=stampOf(body);   /* R1: what this open was made from, which the poll's stamp is compared with */
    /* THE ACCOUNT IS THE LIVE DOCUMENT OR NOTHING. A live document that will not open must not let
       Account draw a sealed issue as the account, old balance and all, while the overdue lead and the hold
       go quiet. It is a place held for it (bad), drawn as could-not-be-read with Try again, and show() keeps the
       pay gate on its last known state. An account with issues and no live document at all is read the same way; one
       with neither is a new account, which pickStmt says so. */
    var l=null;
    if(body.live&&(body.liveStatus==='current'||body.liveStatus==='fixture')){
      try{
        l=JSON.parse(await openLive(ck, body.live));
        if(body.liveStatus==='current'&&(!body.live.buildId||l.buildId!==body.live.buildId)) l=null;
      }catch(e){ l=null; }
    }
    if(l) b.statements.unshift({issued:'now', label:tw('acct.now'), live:true, at:l.at||body.live.at, body:l.body, owed:l.owed, pay:l.pay||null});
    /* A current live document needs both the Worker's revision check and its matching sealed stamp.
       Test fixtures are separate from real accounts and keep their own invented document. */
    else if(body.liveStatus==='updating') b.statements.unshift({issued:'now', label:tw('acct.now'), live:true, bad:'acct.updating'});
    else if(body.liveStatus==='unavailable') b.statements.unshift({issued:'now', label:tw('acct.now'), live:true, bad:'acct.unavailable'});
    /* NONE IS AN ACCOUNT THE PUBLISH PROVED HAS NO STATEMENT YET (no order folded, or an admin code): no place is
       held for one, so Home draws a new account's own words and not "updating" for ever. The Worker's none alone does that for a record the publish
       sealed with no issues (every record); this holds it for one that still carries an issue */
    else if(body.liveStatus==='none'){ /* nothing held */ }
    else if(body.live||b.statements.length) b.statements.unshift({issued:'now', label:tw('acct.now'), live:true, bad:body.live?'acct.unread':'acct.later'});
    /* the sealed issues are off the Counter, his View as them included, so no page draws an earlier statement; they stay on disk.
       This only cuts a sealed issue a record still carries until it is republished */
    b.statements=b.statements.slice(0,1).filter(function(s){ return s.live; });
    if(body.card){ try{ x.card=JSON.parse(await open(ck, body.card)); }catch(e){ /* the statement still opens; the card is simply absent */ } }
    if(body.prices){ try{ x.prices=await openList(ck, body.prices); }catch(e){ /* the statements still open; the list is simply absent */ } }
    return x;
  }
  /* A BOOK HE HAS TURNED OFF IS NOT ON THEIR PAGE (stmt/books.js). It is cut from the list and the card as they are opened, so
     nothing drawn from them (the prices, what is coming back, Order again, the card) can show it; his own Order for them keeps every book */
  function booksCut(o){
    if(!o||act) return;
    ['products','soon'].forEach(function(k){ if(Array.isArray(o[k])) o[k]=o[k].filter(function(p){ return offBooks.indexOf(p.product)<0; }); });
  }
  function enter(u, body, b, x, ck, keep){
    say(''); again(false);
    /* S3 3.5: the same account let in again (a lapse reopened, a sign-in on the Sheet, a return re-read) keeps
       the draft, the tab, the month and the place on the page */
    var same=!!keep&&u===user&&!!bundle, t=tab, sy=window.scrollY||0, mf=AMF.pick;
    awayLocked=false;
    prices=x.prices; assoc=x.assoc; admin=x.admin; adminName=x.adminName; card=x.card; curCk=ck||null;
    user=u; session=body.session||'';
    if(!same){ voiceStop(false); voiceHush(); liveStop(); orders=[]; pools=[]; claims=[]; draft={}; closePay(true); payDue=null; liveAt=''; ordersFailed=false; readAt=0; thClose(); thPut(null); thOut=[]; thSig=''; thWhy=''; }
    view=!!(OWNER&&body.byMaster); act=view&&actWant;
    booksCut(prices); booksCut(card);
    if(linkBox) linkBox.hidden=true;
    if(opening) opening.hidden=true;
    lapse.hidden=true; closeSignedOut(true);
    show(b);
    drawPrices();
    drawKeep();
    drawDev();
    /* HOME OPENS FIRST (S7 7.1), over the line too, where it leads with what to pay; an address naming a place opens
       that place once. The same account let in again stays where it was, the order sheet open over it included,
       unless that place has gone (Rewards, for an account no longer an associate) */
    if(!same){ var w=wantPlace; wantPlace=''; placeShow(w||'home'); }
    else if(placeBtns(t)[0].hidden) placeShow(t);
    if(ADMIN&&admin&&!adminTried&&!view){ adminTried=true; adminGo(); }
    if(same){
      if(mf&&mfil.querySelector('button[data-mf="'+mf+'"]')){ AMF.pick=mf; applyMonths(); }
      window.scrollTo(0,sy);
      if(draft.sheetBack){ draft.sheetBack=false; sheetOpen(); }
    }
  }
  async function follow(stale){
    if(session){ await loadOrders(); await loadCounterHours(); if(stale()) return false; if(poll)clearInterval(poll); poll=setInterval(refresh, POLL_MS); liveStart(); if(TESTS.indexOf(user)>=0) bullRead(); }
    else if(view){ await loadView(user); await loadCounterHours(); if(stale()) return false; }   /* View as them reads them too, so its status says open or closed */   /* stmt/owner.js: his route alone carries it; Order as them reads the Counter's hours as theirs does */
    setHold(); drawOrder(); drawPayHead();   /* S6 6.5 and 6.7: the claims come with the orders, and may lift the hold */
    payNumLoad();   /* Phase 7b: the numbers the pay sheet shows, ready before it opens; asked on a session alone */
    if(session) payqBack();   /* S6 fix: a question the last open left unanswered */
    if(session) pkFile();   /* chat step 4: this phone's key for a photo of ours, made once and filed */
    return true;
  }

  /* ---- SPEED WAVE 2 L2: THE LIVE SOCKET. An open page holds one WebSocket to the order book, which tells it WHAT KIND of thing
     moved (an order, a claim, a pool, the thread) and its id, never a figure or a word; the page reads what it always read. The customer's
     proof is the handshake itself: the subprotocols are "stmt" and the session's word, two hashes and never the token, for a log keeps that
     header as it came (stmt/orders.js sessionOfSocket); so no token sits in an address, a message or a log. While the socket
     is up the polls fall to a minute and stay as the net; on its loss they return to ten seconds and two, and the socket reconnects after 1, 2,
     4 ... 30 seconds. Three attempts in a row that never reach hello stop until the page is shown again. A ping every 45 seconds must be
     answered within 5 or the socket is let go and made again. The owner's page opens its own through the same function. ---- */
  var LIVE_ON=__LIVE__, LIVE_NET_MS=60000, LIVE_PING_MS=45000, LIVE_PONG_MS=5000;
  function liveSocket(cfg){
    var ws=null, hello=false, fails=0, wait=1000, retryT=null, pingT=null, pongT=null, shut=false;
    function addr(){ return (location.protocol==='https:'?'wss://':'ws://')+location.host+cfg.path; }
    function stopBeat(){ if(pingT){ clearInterval(pingT); pingT=null; } if(pongT){ clearTimeout(pongT); pongT=null; } }
    function beat(){
      stopBeat();
      pingT=setInterval(probe,LIVE_PING_MS);
    }
    function probe(){
      var s=ws; if(!s||s.readyState!==1) return;
      try{ s.send('ping'); }catch(e){ return; }
      if(pongT) clearTimeout(pongT);
      pongT=setTimeout(function(){ pongT=null; try{ s.close(); }catch(e){} lost(s); },LIVE_PONG_MS);
    }
    function lost(s){
      if(ws!==s) return;
      ws=null; stopBeat();
      var was=hello; hello=false;
      if(was) cfg.down(); else fails++;
      if(shut||fails>=3) return;
      retryT=setTimeout(function(){ retryT=null; connect(); },wait); wait=Math.min(wait*2,30000);
    }
    function connect(){
      if(shut||ws||typeof WebSocket!=='function') return;
      var s, p=null;
      if(cfg.protos){ p=cfg.protos(connect); if(!p) return; }   /* not worked out yet: it calls back once it is */
      try{ s=p?new WebSocket(addr(),p):new WebSocket(addr()); }catch(e){ fails++; return; }
      ws=s; hello=false;
      s.onmessage=function(ev){
        if(ws!==s) return;
        if(ev.data==='pong'){ if(pongT){ clearTimeout(pongT); pongT=null; } return; }
        var m=null; try{ m=JSON.parse(ev.data); }catch(e){ return; }
        if(!m||typeof m.k!=='string') return;
        if(m.k==='hello'){ if(hello) return; hello=true; fails=0; wait=1000; beat(); cfg.up(); return; }
        if(hello) cfg.event(m);
      };
      s.onclose=function(){ lost(s); };
      s.onerror=function(){};
    }
    /* a socket an iPhone left half open while the page was away is asked at once on the return (Fable's re-check of L2), not at the next ping */
    function wake(){
      if(shut) return;
      if(ws){ if(hello) probe(); return; }
      fails=0; wait=1000;
      if(retryT){ clearTimeout(retryT); retryT=null; }
      connect();
    }
    function onShown(){ if(!document.hidden) wake(); }
    document.addEventListener('visibilitychange',onShown);
    window.addEventListener('pageshow',wake);
    connect();
    /* chat step 5: the one note a page sends beside the ping, and only once hello has come (stmt/orderbook.js typingOf) */
    function noteOut(t){ var s=ws; if(!s||!hello||s.readyState!==1) return false; try{ s.send(t); return true; }catch(e){ return false; } }
    return { wake:wake, send:noteOut, close:function(){
      shut=true; if(retryT){ clearTimeout(retryT); retryT=null; } stopBeat();
      document.removeEventListener('visibilitychange',onShown); window.removeEventListener('pageshow',wake);
      var s=ws, was=hello; ws=null; hello=false;
      if(s){ try{ s.close(); }catch(e){} }
      if(was) cfg.down();
    } };
  }
  var live=null, liveT=null, liveBusy=false, liveAgain=false, liveHad=false, POLL_BASE=POLL_MS, TH_BASE=TH_MS;
  function pollSet(){ if(poll){ clearInterval(poll); poll=setInterval(refresh, POLL_MS); } }
  function thSet(){ if(thTimer){ clearInterval(thTimer); thTimer=setInterval(thRead,TH_MS); } }
  /* one re-read a burst of events, never two at once: what arrives while one is out runs again after it */
  function liveRead(){ if(liveT) return; liveT=setTimeout(function(){ liveT=null; liveRun(); },250); }
  async function liveRun(){
    if(liveBusy){ liveAgain=true; return; }
    liveBusy=true;
    try{ await refresh(); }catch(e){ /* the next event or the poll reads again */ }
    liveBusy=false;
    if(liveAgain){ liveAgain=false; liveRead(); }
  }
  /* the session's word for its socket: worked out once a session, and the socket opens when it is */
  var liveWord={ of:'', word:'', busy:false }, liveAsk=null;
  async function sha(t){ var h=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))), s='', i; for(i=0;i<h.length;i++) s+=(h[i]<16?'0':'')+h[i].toString(16); return s; }
  function liveProtos(again){
    var of=session; liveAsk=again;   /* the newest asker is the one called back */
    if(liveWord.word&&liveWord.of===of) return ['stmt',liveWord.word];
    if(!of||liveWord.busy) return null;
    liveWord.busy=true;
    Promise.all([sha(of),sha('live:'+of)]).then(function(h){ liveWord={ of:of, word:'s.'+h[0]+'.'+h[1], busy:false }; liveAsk(); },function(){ liveWord.busy=false; });
    return null;
  }
  function liveStart(){
    if(!LIVE_ON||OWNER||!session) return;
    if(live){ live.wake(); return; }
    live=liveSocket({ path:'/live', protos:liveProtos,
      up:function(){ POLL_MS=LIVE_NET_MS; TH_MS=LIVE_NET_MS; pollSet(); thSet(); if(liveHad) liveRead(); liveHad=true; hereTo=0; hereDraw(); },
      down:function(){ POLL_MS=POLL_BASE; TH_MS=TH_BASE; pollSet(); thSet(); },
      event:function(m){
        /* chat step 5: his typing note draws Typing and asks for nothing; a line that moves a conversation takes its Typing away */
        if(m.k==='typing'){ typingHeard(m.c); return; }
        /* AA10-KUL idea 4: his here note draws the head of their messages and asks for nothing */
        if(m.k==='here'){ hereHeard(m.on===true,m.ms); return; }
        if(m.k==='thread') typingGone('thread'); else if(m.k==='order'&&typeof m.id==='string') typingGone(m.id);
        if(m.k==='thread'&&thSheetEl&&!thSheetEl.hidden){ thRead(); return; }
        if(m.k==='order'||m.k==='claim'||m.k==='pool'||m.k==='thread') liveRead();
      } });
  }
  /* ---- CHAT STEP 5 (files both ways, on the card's recommended "PDFs, up to 10 MB"): A PDF IN THE CHAT, SEALED AS A PHOTO IS.
     Attach, then PDF, opens the phone's picker of files: the file chosen is read here, refused where it does not begin as a PDF does (%PDF-) or is
     over DOC_MAX, and sealed to his slip key under the photo's own info with its name inside (two bytes of the name's length, the name in UTF-8,
     then the file), since a file's name can carry a person's (rule 2), so the site sees only its size. It stands ready in the reply line as a
     tile and goes as a line of its own that says PDF. This page holds what it sent this visit (draft.docs) and opens it again from there; after
     that it says it went sealed. A PDF of ours is opened only when asked (Open), its key unwrapped by this phone's own as a photo of ours is, and
     handed to the phone's share sheet or saved; never on his read-only view. ---- */
  var DOC_MAX=10*1024*1024, DOC_NAME=120;
  /* the name a PDF goes and opens under: no control character, 120 letters at most, ending .pdf */
  function docName(n){
    var s=String(n||''), out='';
    /* no control character, nor a mark that turns or hides letters (zero widths, the bidirectional marks, the byte order mark), so it reads as it is */
    for(var i=0;i<s.length;i++){ var c=s.charCodeAt(i); if(c<32||(c>=127&&c<160)||(c>=8203&&c<=8207)||(c>=8232&&c<=8238)||(c>=8294&&c<=8297)||c===65279) continue; out+=s.charAt(i); }
    var cs=Array.from(out.trim()); if(!cs.length) cs=Array.from('document');
    if(!(/[.]pdf$/i).test(cs.join(''))) cs=cs.concat(Array.from('.pdf'));
    /* one too long keeps its start and its .pdf */
    if(cs.length>DOC_NAME) cs=cs.slice(0,DOC_NAME-4).concat(cs.slice(-4));
    return cs.join('');
  }
  function docMagic(b){ return !!b&&b.length>=5&&b[0]===37&&b[1]===80&&b[2]===68&&b[3]===70&&b[4]===45; }
  function docPack(name,bytes){ var nb=new TextEncoder().encode(name), out=new Uint8Array(2+nb.length+bytes.length); out[0]=nb.length>>8; out[1]=nb.length&255; out.set(nb,2); out.set(bytes,2+nb.length); return out; }
  /* what a sealed PDF opens to: its name and its bytes, or null where it is not one */
  function docUnpack(pt){
    var a=new Uint8Array(pt); if(a.length<8) return null;
    var n=(a[0]<<8)|a[1]; if(n<1||n>4*DOC_NAME||a.length<2+n+5) return null;
    var name; try{ name=new TextDecoder('utf-8',{fatal:true}).decode(a.subarray(2,2+n)); }catch(e){ return null; }
    var bytes=a.subarray(2+n); return docMagic(bytes)?{name:docName(name), bytes:bytes}:null;
  }
  function docSize(n){ n=+n||0; return n<1048576?tw('msg.kb',{n:Math.max(1,Math.round(n/1024))}):tw('msg.mb',{n:Math.round(n/104857.6)/10}); }
  /* the PDF chosen, sealed: {file, sealed, id, name, size, blob}, or {said} with why it cannot go */
  async function docMake(file){
    if(!file) return {said:tw('msg.fileNot')};
    if(file.size>DOC_MAX) return {said:tw('msg.fileBig')};
    try{
      var bytes=new Uint8Array(await slipRead(file,'readAsArrayBuffer'));
      if(bytes.length>DOC_MAX) return {said:tw('msg.fileBig')};
      if(!docMagic(bytes)) return {said:tw('msg.fileNot')};
      var name=docName(file.name), sealed=await slipSeal(SLIPKEY,docPack(name,bytes),'salt-photo v1');
      return {file:true, sealed:sealed, id:await picIdOf(sealed.ct), name:name, size:bytes.length, blob:new Blob([bytes],{type:'application/pdf'})};
    }catch(e){ return {said:tw('msg.fileRead')}; }
  }
  /* as a photo chosen: a reply or what was ready gives way only once it is sealed; one that cannot go leaves both as they were */
  async function docPick(conv,file){
    var mine=ticket, pr=(draft.picReady=draft.picReady||{}), prev=pr[conv];
    if(!SLIPKEY||ro()||(prev&&prev.busy)||!file) return;
    var slot={busy:true}; pr[conv]=slot; lineSaid(conv,tw('msg.fileWork')); picRedraw(conv);
    var got=await docMake(file);
    if(mine!==ticket||draft.picReady!==pr||pr[conv]!==slot) return;
    if(got.said){ if(prev) pr[conv]=prev; else delete pr[conv]; lineSaid(conv,got.said); }
    else { if(conv==='thread') draft.thRe=null; else if(draft.oRe) delete draft.oRe[conv]; pr[conv]=got; lineSaid(conv,''); }
    picRedraw(conv);
  }
  function docKeep(p){ if(p&&p.id&&p.blob) (draft.docs=draft.docs||{})[p.id]={name:p.name, size:p.size, blob:p.blob}; }
  /* a landed PDF line: theirs as this visit holds it, or sealed; ours as this visit opened it (draft.hisDocs), unopened until asked */
  function docLn(m){
    var id=m.pic;
    if(m.by!=='desk'){ var k=(draft.docs||{})[id]; return k?{file:true, id:id, name:k.name, size:k.size, blob:k.blob}:{file:true, id:id, s:'sealed', size:m.doc}; }
    if(view) return {file:true, his:true, id:id, s:'us', size:m.doc};
    var h=(draft.hisDocs||{})[id]||{};
    return {file:true, his:true, id:id, s:h.s||'', name:h.name, size:h.size||m.doc, blob:h.blob};
  }
  /* its words (Ambient 0.7.72): the glyph, the lock while it is sealed away from this page; the name where it is known; what it is and its size, or its state */
  function docWords(t,p){
    var s=p.blob?'':p.s||'', lock=s==='sealed'||s==='other'||s==='us', f=el('span','amb-msg__file');
    f.appendChild(ambIcon(lock?'lock':'doc'));
    f.appendChild(el('span','amb-msg__file-name',p.name||tw('msg.fileName')));
    f.appendChild(el('span','amb-msg__file-meta',tw({sealed:'msg.fileSealed', other:'msg.fileOther', us:'msg.fileUs', gone:'msg.fileGone', bad:'msg.fileBad', opening:'msg.fileOpening'}[s]||'msg.fileSize',{s:docSize(p.size)})));
    t.appendChild(f);
  }
  /* what Open does: a PDF held here is handed over at once; one of ours not yet opened opens in a sheet; one sealed away, gone or on his view has none */
  function docAct(ln){
    var p=ln.pic; if(!p||!p.file) return null;
    if(p.blob) return function(){ docGive(p); };
    if(p.his&&['other','us','gone'].indexOf(p.s)<0) return function(b){ docSheet(ln,b); };
    return null;
  }
  /* the PDF to the phone: its share sheet where it takes files (Books, Files, a viewer), else a download under its name, also where a share is refused */
  function docGive(v){
    var f=null; try{ f=new File([v.blob],v.name,{type:'application/pdf'}); }catch(e){ f=null; }
    function docSaveAs(){
      var u=URL.createObjectURL(v.blob), l=document.createElement('a'); l.href=u; l.download=v.name; document.body.appendChild(l); l.click(); document.body.removeChild(l);
      /* a browser that asks where to save first can take its time: a minute before the address goes */
      setTimeout(function(){ URL.revokeObjectURL(u); },60000);
    }
    /* a computer saves it (its share dialog offers no Save or Open); a phone hands it to its share sheet, which opens or keeps it */
    var fine=false; try{ fine=!!(window.matchMedia&&window.matchMedia('(pointer: fine)').matches); }catch(e){ fine=false; }
    try{
      if(!fine&&f&&navigator.canShare&&navigator.canShare({files:[f]})){ navigator.share({files:[f]}).then(null,function(e){ if(e&&e.name==='AbortError') return; docSaveAs(); }); return; }
    }catch(e){ /* a share that throws falls to the download */ }
    docSaveAs();
  }
  /* Open on a PDF of ours: a sheet that opens it (a share sheet asks for a tap of its own, so the PDF opened is handed over by Open the PDF) */
  function docSheet(ln,from){
    picShut(true);
    var box=sheetNode('picSheet','picsheet','picT'), head=el('div','amb-sheet__head'), body=el('div','amb-sheet__body'), h=el('h2','amb-sheet__title',tw('msg.fileFromUs')), x=el('button','amb-circle'), say=statusLine(''), go=el('button','amb-pill',tw('msg.fileOpenIt'));
    h.id='picT'; x.type='button'; x.setAttribute('aria-label',tw('msg.fileShut')); x.appendChild(ambIcon('close')); x.addEventListener('click',function(){ picShut(); });
    go.type='button'; go.hidden=true; go.setAttribute('data-doc-give','');
    head.appendChild(h); head.appendChild(x); body.appendChild(say); body.appendChild(go); box.appendChild(head); box.appendChild(body);
    picSheetUp(box,from);
    docOpen(ln.m.pic,ln.conv,ln.m.at,say,go);
  }
  async function docOpen(id,conv,at,say,go){
    var d=draft, hd=(d.hisDocs=d.hisDocs||{}), mine=ticket, at2=(d.docAt=d.docAt||{});
    /* the sheet last opened on this PDF hears how it went, also where an earlier sheet asked first and was shut */
    at2[id]={say:say, go:go};
    function docReady(v){ var c=at2[id]; c.say.textContent=tw('msg.fileIs',{n:v.name, s:docSize(v.size)}); c.go.hidden=false; c.go.onclick=function(){ docGive(v); }; try{ c.go.focus({preventScroll:true}); }catch(e){} }
    function docPut(v,k){ if(mine!==ticket||d!==draft) return; hd[id]=v; at2[id].say.textContent=tw(k); hisPicDraw(conv); }
    if(hd[id]&&hd[id].blob){ docReady(hd[id]); return; }
    if(hd[id]&&hd[id].s==='opening'){ say.textContent=tw('msg.fileOpeningSay'); return; }
    hd[id]={s:'opening'}; say.textContent=tw('msg.fileOpeningSay'); hisPicDraw(conv);
    try{
      var r=pkMay()?await pkRead(user):null;
      if(!r){ docPut({s:'other'},'msg.fileOtherSay'); return; }
      var a=await api('/pics/'+encodeURIComponent(id));
      if(!(a.body&&a.body.ok)){
        /* a line that came a moment ago may name a PDF not yet in the store: Open again in a moment */
        if(a.status===404&&Date.now()-Date.parse(at)<PIC_FRESH){ docPut({s:''},'msg.fileWait'); return; }
        docPut({s:a.status===404?'gone':'bad'},a.status===404?'msg.fileGoneSay':'msg.fileBadSay'); return;
      }
      var pt=await hisOpen(r,a.body.photo);
      if(!pt){ docPut({s:'other'},'msg.fileOtherSay'); return; }
      var u=docUnpack(pt);
      if(!u){ docPut({s:'bad'},'msg.fileBadSay'); return; }
      var v={s:'open', name:u.name, size:u.bytes.length, blob:new Blob([u.bytes],{type:'application/pdf'})};
      if(mine!==ticket||d!==draft) return;
      hd[id]=v; hisPicDraw(conv); docReady(v);
    }catch(e){ docPut({s:'bad'},'msg.fileBadSay'); }
  }
  /* ---- CHAT STEP 5: A VOICE NOTE. A circle in Send's place while the box holds nothing to send
     records (Ambient 0.7.73); while it records, one line takes the box: a circle that throws it away, the time so far, a circle that stops, and it
     stops by itself at VOICE_SEC. What the phone's recorder made is turned here into one plain sound every phone plays (VOICE_HZ, one channel,
     16-bit WAV), sealed to his slip key as a photo is (the site works the line's length out from its size, so a line never says a length it is
     not), and stands ready in the reply line behind its own play circle; Send sends it as a line of its own. Its line plays it in this page: theirs
     from the copy kept this visit, ours opened with this phone's key on the first tap. Played as a data: sound, since this policy allows no blob:
     (media-src data:), one at a time. Never on his read-only view. ---- */
  var VOICE_SEC=120, VOICE_HZ=16000, vrec=null, vplay=null;
  function voiceCan(){ try{ return !!(window.MediaRecorder&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&(window.AudioContext||window.webkitAudioContext)); }catch(e){ return false; } }
  function voiceLen(s){ s=Math.max(0,Math.round(+s||0)); var r=s%60; return Math.floor(s/60)+':'+(r<10?'0':'')+r; }
  function voiceStr(v,o,s){ for(var i=0;i<s.length;i++) v.setUint8(o+i,s.charCodeAt(i)); }
  /* a WAV of n samples, its head written and its samples left at nought for the caller */
  function voiceHead(n){
    var v=new DataView(new ArrayBuffer(44+n*2));
    voiceStr(v,0,'RIFF'); v.setUint32(4,36+n*2,true); voiceStr(v,8,'WAVE'); voiceStr(v,12,'fmt'); v.setUint8(15,32); v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true);
    v.setUint32(24,VOICE_HZ,true); v.setUint32(28,VOICE_HZ*2,true); v.setUint16(32,2,true); v.setUint16(34,16,true); voiceStr(v,36,'data'); v.setUint32(40,n*2,true);
    return v;
  }
  /* a sound this page made: its head as voiceHead writes it (one channel of 16-bit samples at VOICE_HZ) and its samples all there */
  function voiceRiff(b){
    if(!b||b.length<46) return false;
    var v=new DataView(b.buffer,b.byteOffset,b.byteLength), w=function(o){ return String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]); };
    return w(0)==='RIFF'&&w(8)==='WAVE'&&w(12).slice(0,3)==='fmt'&&v.getUint16(20,true)===1&&v.getUint16(22,true)===1&&v.getUint32(24,true)===VOICE_HZ&&v.getUint16(34,true)===16&&w(36)==='data'&&v.getUint32(40,true)===b.length-44;
  }
  function voiceUrl(b){ return 'data:audio/wav;base64,'+b64e(b); }
  /* what the recorder made, decoded by the phone and brought down to one channel at VOICE_HZ (each sample the mean of those it stands for), at most VOICE_SEC */
  async function voiceWav(blob){
    var AC=window.AudioContext||window.webkitAudioContext, ab=await slipRead(blob,'readAsArrayBuffer'), ac=new AC(), buf=null;
    try{ buf=await new Promise(function(ok,no){ var p=ac.decodeAudioData(ab,ok,no); if(p&&p.then) p.then(ok,no); }); }
    finally{ try{ ac.close(); }catch(e){ /* a context that cannot close is let go */ } }
    var ch=buf.numberOfChannels, n=buf.length, k=buf.sampleRate/VOICE_HZ, out=Math.min(Math.floor(n/k),VOICE_SEC*VOICE_HZ), data=[], v=voiceHead(out);
    for(var c=0;c<ch;c++) data.push(buf.getChannelData(c));
    for(var i=0;i<out;i++){
      var a=Math.floor(i*k), b=Math.min(n,Math.max(a+1,Math.floor((i+1)*k))), s=0;
      for(var c2=0;c2<ch;c2++){ var d=data[c2]; for(var j=a;j<b;j++) s+=d[j]; }
      s=s/(ch*(b-a)); s=s<-1?-1:s>1?1:s; v.setInt16(44+i*2,Math.round(s<0?s*32768:s*32767),true);
    }
    return new Uint8Array(v.buffer);
  }
  /* the voice note made, sealed: {voice, sealed, id, sec, url}, or {said} with why it cannot go */
  async function voiceMake(blob){
    try{
      var wav=await voiceWav(blob);
      if(wav.length<44+VOICE_HZ*2) return {said:tw('msg.voiceShort')};
      var sealed=await slipSeal(SLIPKEY,wav,'salt-photo v1');
      return {voice:true, sealed:sealed, id:await picIdOf(sealed.ct), sec:Math.min(VOICE_SEC,Math.round((wav.length-44)/(VOICE_HZ*2))), url:voiceUrl(wav)};
    }catch(e){ return {said:tw('msg.voiceRead')}; }
  }
  function voiceTracks(st){ try{ st.getTracks().forEach(function(t){ t.stop(); }); }catch(e){ /* a stream already let go */ } }
  /* the circle in Send's place: the phone asks for its microphone once; refused, the box says so and stays as it was */
  async function voiceStart(conv){
    var pr=picReadyOf(conv);
    if(vrec||!SLIPKEY||ro()||!voiceCan()||(pr&&(pr.busy||pr.id))) return;
    var mine=ticket, s={conv:conv, chunks:[]}, st=null, mr=null;
    vrec=s; voiceHush(); voiceSwap(conv);
    try{ st=await navigator.mediaDevices.getUserMedia({audio:true}); mr=new MediaRecorder(st); }catch(e){ mr=null; }
    if(vrec!==s||mine!==ticket){ if(st) voiceTracks(st); if(vrec===s){ vrec=null; voiceSwap(conv); } return; }
    if(mr) try{ mr.ondataavailable=function(ev){ if(ev.data&&ev.data.size) s.chunks.push(ev.data); }; mr.start(); }catch(e){ mr=null; }
    if(!mr){ if(st) voiceTracks(st); vrec=null; voiceSwap(conv); lineSaid(conv,tw('msg.voiceNoMic')); return; }
    s.st=st; s.mr=mr; s.at=Date.now();
    /* stopped by Stop it is made (s.keep); stopped by the phone (the microphone taken by a call, an error) it is kept as Stop keeps it */
    mr.onstop=function(){ s.stopped=true; voiceTracks(st); if(s.keep) voiceMade(s); else if(vrec===s) voiceStop(true); };
    mr.onerror=function(){ if(vrec===s) voiceStop(true); };
    s.tick=setInterval(function(){ if(vrec!==s) return; voiceTick(s); if(Date.now()-s.at>=VOICE_SEC*1000) voiceStop(true,'msg.voiceMax'); },250);
    lineSaid(conv,''); voiceSwap(conv); voiceFocus(conv,'[data-voice-stop]');
  }
  /* stopped, it is kept and made ready; thrown away, nothing is kept */
  function voiceStop(keep,said){
    var s=vrec; if(!s) return;
    vrec=null; clearInterval(s.tick); s.keep=!!keep&&!!s.mr;
    if(s.keep){ s.slot={busy:true}; (draft.picReady=draft.picReady||{})[s.conv]=s.slot; s.said=said||''; lineSaid(s.conv,tw('msg.voiceWork')); }
    if(s.mr&&s.mr.state!=='inactive'){ try{ s.mr.stop(); }catch(e){ voiceTracks(s.st); s.stopped=true; } }
    else if(s.st) voiceTracks(s.st);
    if(s.keep&&s.stopped) voiceMade(s);   /* a recorder already stopped is made at once; one still stopping is made by its stop */
    picRedraw(s.conv); voiceSwap(s.conv);
  }
  /* an order's recording, its order no longer shown (its place left, the list, another order): stopped and kept ready in its box */
  function voiceAway(){ if(vrec&&vrec.conv!=='thread'&&(tab!=='order'||draft.oOpen!==vrec.conv)) voiceStop(true); }
  /* the focus moved within one box (Ambient 0.7.73's guide): only while it is in that conversation (its sheet, or its order's screen) or nowhere, and only to
     a control drawn, so a note made while they are elsewhere takes nothing */
  function voiceFocus(conv,sel){
    var f=null, a=document.activeElement, w;
    [].forEach.call(document.querySelectorAll('button[data-voice-mic]'),function(m){ if(m.getAttribute('data-voice-mic')===conv) f=m.closest('form'); });
    w=f&&f.closest('#thSheet');
    if(!f||(a&&a!==document.body&&a!==w&&!f.contains(a))) return false;   /* only from the box itself, its sheet or nowhere: an open menu or Pay keeps it */
    var n=f.querySelector(sel); if(!n||n.hidden||!n.getClientRects().length) return false;
    try{ n.focus(); }catch(e){ return false; }
    return true;
  }
  async function voiceMade(s){
    if(s.made) return; s.made=true;
    var conv=s.conv, pr=draft.picReady||{}, got=await voiceMake(new Blob(s.chunks,{type:(s.mr&&s.mr.mimeType)||'audio/webm'}));
    if(draft.picReady!==pr||pr[conv]!==s.slot) return;   /* Log out and another account start a fresh draft; a relock keeps the draft and the note */
    if(got.said){ delete pr[conv]; lineSaid(conv,got.said); }
    else { if(conv==='thread') draft.thRe=null; else if(draft.oRe) delete draft.oRe[conv]; pr[conv]=got; lineSaid(conv,s.said?tw(s.said):''); }
    picRedraw(conv);
    if(!got.said) voiceFocus(conv,'.amb-compose__ref-play');
  }
  function voiceTick(s){ var w=tw('msg.voiceRecAt',{l:voiceLen((Date.now()-s.at)/1000)}); [].forEach.call(document.querySelectorAll('[data-voice-time]'),function(n){ if(n.getAttribute('data-voice-time')===s.conv&&n.textContent!==w) n.textContent=w; }); }
  /* the circle that records and its recording line, in a conversation's box: the circle after Send, the line straight after the field */
  function voiceAdd(conv,field,send){
    var mic=el('button','amb-circle amb-circle--lg amb-compose__voice'), rec=el('div','amb-compose__rec'), bin=el('button','amb-circle'), tm=el('span','amb-compose__rec-time'), stop=el('button','amb-circle amb-circle--lg');
    mic.type='button'; mic.setAttribute('aria-label',tw('msg.voiceRec')); mic.setAttribute('data-voice-mic',conv); mic.appendChild(ambIcon('mic'));
    bin.type='button'; bin.setAttribute('aria-label',tw('msg.voiceBin')); bin.setAttribute('data-voice-bin',conv); bin.appendChild(ambIcon('trash'));
    tm.setAttribute('role','timer'); tm.setAttribute('data-voice-time',conv);
    stop.type='button'; stop.setAttribute('aria-label',tw('msg.voiceStop')); stop.setAttribute('data-voice-stop',conv); stop.appendChild(ambIcon('stop'));
    rec.setAttribute('data-voice-rec',conv); rec.hidden=true; rec.appendChild(bin); rec.appendChild(tm); rec.appendChild(stop);
    mic.addEventListener('click',function(){ voiceStart(conv); });
    bin.addEventListener('click',function(){ voiceStop(false); if(!voiceFocus(conv,'button[data-voice-mic]')) try{ field.focus(); }catch(e){} });
    stop.addEventListener('click',function(){ voiceStop(true); });
    field.addEventListener('input',function(){ voiceSwap(conv); });
    field.parentNode.insertBefore(rec,field.nextSibling); send.parentNode.insertBefore(mic,send.nextSibling);
    voiceSwapIn(mic,conv);
  }
  /* which stands: the recording line while it records, else the circle that records while the box holds nothing to send, else Send */
  function voiceSwap(conv){
    [].forEach.call(document.querySelectorAll('button[data-voice-mic]'),function(mic){ if(mic.getAttribute('data-voice-mic')===conv) voiceSwapIn(mic,conv); });
  }
  /* one box, read from its own circle: a box still being drawn is not in the page yet, so the page's search would miss it */
  function voiceSwapIn(mic,conv){
    var f=mic.closest('form'), field=f&&f.querySelector('input.amb-input'), send=f&&f.querySelector('button[type="submit"]'), rec=f&&f.querySelector('[data-voice-rec]'), at=f&&f.querySelector('.amb-menu-at');
    if(!field||!send||!rec) return;
    var on=!!vrec&&vrec.conv===conv&&!!vrec.mr, pr=picReadyOf(conv), edit=conv==='thread'?!!draft.thEdit:!!(draft.oEdit||{})[conv];
    var can=!!SLIPKEY&&!ro()&&voiceCan()&&!edit&&!(pr&&(pr.id||pr.busy))&&!String(field.value||'').trim();
    rec.hidden=!on; field.hidden=on; mic.hidden=on||!can; send.hidden=on||can; mic.disabled=!!vrec;
    if(at) at.hidden=on||(conv==='thread'&&(!SLIPKEY||edit));
    var tm=on&&rec.querySelector('[data-voice-time]'), w=tm&&tw('msg.voiceRecAt',{l:voiceLen((Date.now()-vrec.at)/1000)});
    if(tm&&tm.textContent!==w) tm.textContent=w;
  }
  /* ---- playing: one note at a time, its circle saying Play or Pause and its bar filling as it plays; a note of ours not yet opened is opened on
     the tap, a moment of silence played inside the tap so the phone lets the note play once it is open ---- */
  function voiceOn(key){ return !!vplay&&vplay.key===key&&(vplay.wait||!vplay.a.paused); }
  function voiceAt(key){ return vplay&&vplay.key===key&&!vplay.wait?vplay.a.currentTime||0:0; }
  function voiceFace(key){
    [].forEach.call(document.querySelectorAll('[data-voice]'),function(n){
      if(n.getAttribute('data-voice')!==key) return;
      if(n.tagName==='PROGRESS'){ var t=Math.min(+n.max||0,voiceAt(key)); if(+n.value!==t) n.value=t; return; }
      var on=voiceOn(key), g=on?'pause':'play';
      if(n.getAttribute('data-voice-g')===g) return;
      n.textContent=''; n.appendChild(ambIcon(g)); n.setAttribute('aria-label',tw(on?'msg.voicePause':'msg.voicePlay')); n.setAttribute('data-voice-g',g);
    });
  }
  function voiceHush(){ var p=vplay; if(!p) return; vplay=null; try{ p.a.pause(); }catch(e){ /* nothing playing */ } voiceFace(p.key); }
  function voiceQuiet(){ return voiceUrl(new Uint8Array(voiceHead(160).buffer)); }
  function voiceTap(key,url,open){
    if(vplay&&vplay.key===key){ if(vplay.wait){ voiceHush(); return; } if(vplay.a.paused) vplay.a.play().then(null,function(){ voiceFace(key); }); else vplay.a.pause(); voiceFace(key); return; }
    voiceHush();
    var a=new Audio(url||voiceQuiet()), p={key:key, a:a, wait:!url};
    function voiceGone(){ if(vplay===p){ vplay=null; voiceFace(key); } }
    vplay=p;
    a.addEventListener('timeupdate',function(){ if(vplay===p) voiceFace(key); });
    a.addEventListener('play',function(){ if(vplay===p) voiceFace(key); });
    a.addEventListener('pause',function(){ if(vplay===p) voiceFace(key); });
    a.addEventListener('ended',function(){ if(vplay===p&&!p.wait) voiceGone(); });
    a.play().then(null,function(){ if(!p.wait) voiceGone(); });
    if(!url&&open) open().then(function(u){ if(vplay!==p) return; if(!u){ voiceGone(); return; } p.wait=false; a.src=u; a.play().then(null,voiceGone); voiceFace(key); });
    voiceFace(key);
  }
  /* a landed voice line: theirs as this visit holds it, else sealed; ours as this visit opened it, opened on the first tap */
  function voiceLn(m){
    var id=m.pic, sec=m.aud;
    if(m.by!=='desk'){ var k=(draft.voices||{})[id]; return k?{voice:true, id:id, sec:sec, url:k.url}:{voice:true, id:id, sec:sec, s:'sealed'}; }
    if(view) return {voice:true, his:true, id:id, sec:sec, s:'us'};
    var h=(draft.hisVoices||{})[id]||{};
    return {voice:true, his:true, id:id, sec:sec, s:h.s||'', url:h.url, at:m.at};
  }
  /* a voice note ready, first in the reply line: its own play circle */
  function voiceReadyPlay(p){
    var c=el('button','amb-circle amb-compose__ref-play'), on=voiceOn(p.id);
    c.type='button'; c.setAttribute('data-voice',p.id); c.setAttribute('data-voice-g',on?'pause':'play'); c.setAttribute('aria-label',tw(on?'msg.voicePause':'msg.voicePlay')); c.appendChild(ambIcon(on?'pause':'play'));
    c.addEventListener('click',function(){ voiceTap(p.id,p.url,null); });
    return c;
  }
  function voiceKeep(p){ if(p&&p.id&&p.url) (draft.voices=draft.voices||{})[p.id]={url:p.url, sec:p.sec}; }
  /* its words (Ambient 0.7.73): the circle that plays it and its bar, how far it has played over its length; one this page cannot play holds its
     glyph (the lock while it is sealed away from this page, the microphone once it is no longer kept) and says so; the bar opens the line's acts */
  function voiceWords(t,p,opens,conv){
    var v=el('span','amb-msg__voice'), bar=el(opens?'button':'span','amb-msg__voice-bar'), len=el('span','amb-msg__voice-len'), l=voiceLen(p.sec);
    var shut={sealed:'msg.voiceSentSealed', us:'msg.voiceUs', other:'msg.voiceOther', gone:'msg.voiceGone'}[p.url?'':p.s||''];
    if(shut){ v.appendChild(ambIcon(p.s==='gone'?'mic':'lock')); len.textContent=tw(shut,{l:l}); bar.appendChild(len); v.appendChild(bar); t.appendChild(v); return; }
    var c=el('button','amb-circle amb-msg__play'), on=voiceOn(p.id), tr=el('progress','amb-msg__voice-track');
    c.type='button'; c.setAttribute('data-voice',p.id); c.setAttribute('data-voice-g',on?'pause':'play'); c.setAttribute('aria-label',tw(on?'msg.voicePause':'msg.voicePlay')); c.appendChild(ambIcon(on?'pause':'play'));
    c.addEventListener('click',function(){ voiceTap(p.id,p.url||'',p.his?function(){ return voiceHisOpen(p.id,conv,p.at); }:null); });
    tr.max=Math.max(1,+p.sec||0); tr.value=Math.min(tr.max,voiceAt(p.id)); tr.setAttribute('aria-hidden','true'); tr.setAttribute('data-voice',p.id);
    len.appendChild(el('span','amb-vh',tw('msg.voiceIs')+' ')); len.appendChild(document.createTextNode(l));
    bar.appendChild(tr); bar.appendChild(len); v.appendChild(c); v.appendChild(bar); t.appendChild(v);
  }
  /* one of ours opened with this phone's key: its sound, or null with why said under the box */
  async function voiceHisOpen(id,conv,at){
    var d=draft, hv=(d.hisVoices=d.hisVoices||{}), mine=ticket;
    function voicePut(v,k){ if(mine!==ticket||d!==draft) return null; hv[id]=v; if(k) lineSaid(conv,tw(k)); hisPicDraw(conv); return null; }
    if(hv[id]&&hv[id].url) return hv[id].url;
    hv[id]={s:'opening'};
    try{
      var r=pkMay()?await pkRead(user):null;
      if(!r) return voicePut({s:'other'},'msg.voiceOtherSay');
      var a=await api('/pics/'+encodeURIComponent(id));
      if(!(a.body&&a.body.ok)){
        /* a line that came a moment ago may name a note not yet in the store: play again in a moment */
        if(a.status===404&&Date.now()-Date.parse(at)<PIC_FRESH) return voicePut({s:''},'msg.voiceWait');
        return voicePut({s:a.status===404?'gone':'bad'},a.status===404?'msg.voiceGoneSay':'msg.voiceBadSay');
      }
      var pt=await hisOpen(r,a.body.photo);
      if(!pt) return voicePut({s:'other'},'msg.voiceOtherSay');
      var b=new Uint8Array(pt);
      if(!voiceRiff(b)) return voicePut({s:'bad'},'msg.voiceBadSay');
      if(mine!==ticket||d!==draft) return null;
      var url=voiceUrl(b); hv[id]={s:'open', url:url}; hisPicDraw(conv); return url;
    }catch(e){ return voicePut({s:'bad'},'msg.voiceBadSay'); }
  }
  /* a page put away stops a recording and keeps it, ready, as Stop does */
  document.addEventListener('visibilitychange',function(){ if(document.hidden&&vrec) voiceStop(true); });
  /* ---- CHAT STEP 5: TYPING. While they write in a conversation's box this page tells the book so over the live socket, one
     note every TYPING_SEND_MS at most and only while the socket is up; while he writes, the book tells this page, and the conversation says
     Typing under its lines (Ambient 0.7.65's typing line) for TYPING_SHOW_MS, or until a line of it moves. Nothing is kept, and his read-only
     view sends and draws none. ---- */
  var TYPING_SEND_MS=3000, TYPING_SHOW_MS=6000, typedAt=0, typingTo={};
  function typingTell(c){ if(!live||view||!c||Date.now()-typedAt<TYPING_SEND_MS) return; if(live.send(JSON.stringify({k:'typing',c:c}))) typedAt=Date.now(); }
  function typingOn(c){ return Object.prototype.hasOwnProperty.call(typingTo,c)&&typingTo[c]>Date.now(); }
  function typingHeard(c){ if(typeof c!=='string'||!c) return; typingTo[c]=Date.now()+TYPING_SHOW_MS; typingDraw(); setTimeout(typingDraw,TYPING_SHOW_MS+50); }
  function typingGone(c){ if(!Object.prototype.hasOwnProperty.call(typingTo,c)) return; delete typingTo[c]; typingDraw(); }
  function typingLine(c){ var p=el('p','amb-thread__typing',typingOn(c)?tw('th.typing'):''); p.setAttribute('role','status'); p.setAttribute('data-typing',c); return p; }
  function typingDraw(){ [].forEach.call(document.querySelectorAll('.amb-thread__typing[data-typing]'),function(p){ var w=typingOn(p.getAttribute('data-typing'))?tw('th.typing'):''; if(p.textContent!==w) p.textContent=w; }); }
  /* ---- AA10-KUL IDEA 4: COUNTER IS HERE. The head of their messages says, under the name they write to, Here now while the book
     says he is (his own page open and showing on a screen of his), kept HERE_KEEP_MS from its last word, or as long as the book says it stands
     (ms, on a socket that opens while he is here), or until it says he is not; a socket made again starts with none, the book saying it again
     if it stands; else, while the Counter is open, his usual reply time; while it is closed, when it opens. Only while /hours carries presence,
     his switch on (stmt/presence.js); with nothing to say the head stands hidden. ---- */
  var HERE_KEEP_MS=150000, hereTo=0;
  function hereHeard(on,ms){ var k=typeof ms==='number'&&ms>0?Math.min(ms,HERE_KEEP_MS):HERE_KEEP_MS; hereTo=on?Date.now()+k:0; hereDraw(); if(on) setTimeout(hereDraw,k+50); }
  function hereLine(){
    var H=!hoursError&&counterHours&&typeof counterHours.open==='boolean'?counterHours:null, pr=H&&H.presence, r=pr&&pr.reply;
    if(!pr||typeof pr!=='object') return '';
    if(!H.open) return H.nextOpen?(sameDay(H.nextOpen)?tw('th.back',{t:hhmm(H.nextOpen)}):tw('th.backOn',{t:hhmm(H.nextOpen), d:oDay(H.nextOpen)})):tw('th.closed');
    if(hereTo>Date.now()) return tw('th.here');
    return r&&r.n>=10&&r.n<=30&&r.mins>=5?tw('th.usual',{d:confirmDur(r.mins)}):'';
  }
  function hereDraw(){ var h=document.getElementById('thHead'), p=document.getElementById('thHere'); if(!h||!p) return; var w=hereLine(); if(p.textContent!==w) p.textContent=w; if(h.hidden!==!w) h.hidden=!w; }
  function liveStop(){
    typingTo={}; hereTo=0;
    if(liveT){ clearTimeout(liveT); liveT=null; }
    liveAgain=false; liveHad=false;
    if(live){ var l=live; live=null; l.close(); }
  }

  /* ---- THE ONE-TIME LINK (S3 3.3 and 3.4) -------------------------------------------
     "When sharing the link, QR to the user, the site pre-fills their username and password." The password
     never goes in a message, so the LINK signs them in: the token is in this page's own address, and the
     content key comes back wrapped UNDER it.
     NOTHING IS SPENT UNTIL CONTINUE. The page first asks which account the link opens, which spends nothing,
     so a preview or an app's own browser that runs the page cannot use it up. Continue posts the token with
     this page's own nonce; the Worker burns it and keeps the answer two minutes for that nonce alone, so a
     dropped connection is tried again from here rather than losing the link.
     AN APP'S OWN BROWSER (WhatsApp, Instagram, Facebook, Line, WeChat) keeps nothing once it closes, so it is
     sent to Safari or Chrome with that phone's menu mark before anything is spent; Continue stays, quieter.
     S3 3.4, HIS D1: THE LINK KEEPS THE PHONE SIGNED IN, with the same split key as Keep me signed in: a device key
     in this browser and the content key wrapped under it on the site, neither opening anything alone. */
  var linkBox=document.getElementById('link'), linkGo=document.getElementById('linkGo'),
      linkMsg=document.getElementById('linkMsg');
  var INAPP=/WhatsApp|Instagram|FBAN|FBAV|FB_IAB|FBIOS|FB4A|Line[/]|MicroMessenger/.test(UA);
  function lsay(t,cls){ if(linkMsg){ linkMsg.textContent=t||''; linkMsg.className='msg'+(cls?' '+cls:''); } }
  /* THE TOKEN IS WHAT FOLLOWS THE # OF /s, which a browser never sends, so no log of the site holds it. A link
     written before that carries it in the path (/s/<token>): it still opens, and its address is rewritten to the new
     form at once, so a reload, or the address copied into Safari, does not send it a second time.
     [/] rather than an escaped slash: this script lives in a template literal, where a backslash before a slash is
     eaten and the regex would end at the first one. */
  function signinPage(){ return /^[/]s([/]|$)/.test(location.pathname||''); }
  function signinToken(){
    var old=/^[/]s[/]([A-Za-z0-9_-]{20,64})$/.exec(location.pathname||'');
    if(old){ try{ history.replaceState(history.state,'','/s#'+old[1]); }catch(e){} return old[1]; }
    var m=signinPage()?/^#([A-Za-z0-9_-]{20,64})$/.exec(location.hash||''):null;
    return m?m[1]:null;
  }
  /* one a tab, kept for a reload of the same tab; minted afresh where the storage will not hold it */
  var nonceMem='';
  function linkNonce(){
    var n='';
    try{ n=sessionStorage.getItem('salt-link-nonce')||''; }catch(e){}
    if(!/^[A-Za-z0-9_-]{16,64}$/.test(n)) n=nonceMem||b64e(crypto.getRandomValues(new Uint8Array(18))).replace(/[+]/g,'-').replace(/[/]/g,'_');
    nonceMem=n;
    try{ sessionStorage.setItem('salt-link-nonce', n); }catch(e){}
    return n;
  }
  function linkSpent(cut){
    try{ history.replaceState(history.state,'','/'); }catch(e){}
    linkBox.hidden=true; gate.hidden=false;
    say(tw(cut?'link.cut':'link.spent'),'bad');
  }
  async function showLink(){
    if(OWNER||!linkBox||!signinPage()) return false;
    var tok=signinToken();
    if(!tok){ linkSpent(true); return false; }   /* the link came through cut short: the door says so */
    gate.hidden=true; linkBox.hidden=false;
    if(INAPP){
      document.getElementById('linkInapp').hidden=false;
      document.getElementById('inappIos').hidden=!IOS; document.getElementById('inappDroid').hidden=IOS;
      document.getElementById('linkCopy').hidden=false;
      linkGo.className='amb-pill amb-pill--block amb-pill--quiet'; setW(linkGo,'link.goHere');
    }
    linkGo.disabled=true; lsay(tw('link.checking'),'wait');
    var r=null, body=null;
    try{
      r=await fetch('/open-link', {method:'POST', headers:{'content-type':'application/json'},
        body:JSON.stringify({token:tok, peek:true, nonce:linkNonce()})});
      body=await r.json();
    }catch(e){ /* the question was lost, not the link: Continue still asks the real one */ }
    if(r&&r.status===401){ linkSpent(); return false; }
    if(r&&r.ok&&body&&body.ok&&body.u){
      setW(document.getElementById('linkLead'),'link.leadU',{u:'<span class="mono">'+esch(body.u)+'</span>'});
    }
    linkGo.disabled=false; lsay('');
    return true;
  }
  if(linkBox){
    /* a second link opened over the first in the same tab changes only what follows the #, which loads nothing by itself */
    window.addEventListener('hashchange', function(){ if(signinPage()) location.reload(); });
    document.getElementById('linkCopy').addEventListener('click', async function(){
      try{ await navigator.clipboard.writeText(location.href); lsay(tw('link.copied')); }
      catch(e){ lsay(tw('link.copyFail'),'bad'); }
    });
    linkGo.addEventListener('click', async function(){
      var tok=signinToken();
      if(!tok||busy) return;
      var mine=++ticket, stale=function(){ return mine!==ticket; };
      busy=true; linkGo.disabled=true; lsay(tw('x.opening'),'wait');
      var r, body;
      try{
        r=await fetch('/open-link', {method:'POST', headers:CAN,
          body:JSON.stringify({token:tok, nonce:linkNonce()})});
        body=await r.json();
      }catch(e){ if(stale()) return; busy=false; linkGo.disabled=false; lsay(tw('link.lost'),'bad'); return; }
      if(stale()) return;
      busy=false;
      if(maintBack(body)){ linkGo.disabled=false; lsay(''); return; }   /* his maintenance switch: the link is not spent; the notice stands on this page */
      if(r.status===401){ lsay(''); linkSpent(); return; }
      if(!r.ok||!body.ok){ linkGo.disabled=false; lsay(tw('link.lost'),'bad'); return; }
      /* spent, and the answer is in hand: this address is never presented again */
      try{ history.replaceState(history.state,'','/'); }catch(e){}
      var ck, b;
      try{ ck=await unwrapUnder(new TextEncoder().encode(tok), body.wrap); b=JSON.parse(await open(ck, body.env)); }
      catch(e){ if(!stale()){ lsay(''); linkSpent(); } return; }
      if(stale()) return;
      var x=await openBeside(body, ck, b);
      if(stale()) return;
      lsay('');
      var keep=await askReplace(linkGo, body.u);   /* S3 3.8 */
      if(stale()) return;
      enter(body.u, body, b, x, ck);
      if(!(await follow(stale))) return;
      /* S3 3.4 (his D1): the link keeps this phone signed in, with the same split key the door's tick makes */
      if(keep) await remember(body.u, ck);
      await faceOffer();   /* and the lock is offered */
      askPush();
    });
  }
  /* THE OWNER'S OWN SCRIPT IS SPLICED IN HERE, and only on his route. Everything it
     needs -- say(), el(), stamp(), un, pw, whoacct, busy, OWNER -- is in scope at this point,
     and a customer's page carries none of it: stmt/owner.js. */
  /*__OWNER_JS__*/

  if(!OWNER){/*__TS_DOOR__*/
    /* the cursor lands at once, and a remembered device opens over the top of it: a reader with no
       memory on this phone must never wait on a request to be able to type */
    try{ (un.value?pw:un).focus(); }catch(e){}
    /* a one-time link first, a remembered device second. A reader arriving on a link came to
       use it, and if it is spent the remembered device is still there behind it. S3 3.3: the link is a
       page of its own now, spent on Continue, so the page waits there. */
    var hk=(location.hash||'').slice(1);   /* read before anything waits: a page closed meanwhile has no address */
    (async function(){
      if(ADMIN) lockDoor(pkLockAny());   /* his door on a locked phone */
      if(ADMIN){ if(adminTried) adminNote=tw('admin.retry'); gate.hidden=false; return; }
      if(await showLink()) return;
      /* S3 3.11: the saved app. A key in the address is the one Safari's Keep it on your Home Screen wrote there, and
         only the saved app spends it. S3 FIX: A BROWSER TAB SPENDS ONLY HIS COUNTER'S QR, /app#qr.<key>,
         which the customer's camera opens (3.13), and the Worker opens it for a tab only if his own page minted it,
         so an address one customer sends another never signs the other in; an app's own browser spends nothing */
      var qm=/^qr[.]([A-Za-z0-9_-]{20,64})$/.exec(hk);
      var key=!APP?'':STANDALONE?(qm?qm[1]:TOK_RE.test(hk)?hk:''):(qm&&!INAPP?qm[1]:'');
      /* S3 fix: his QR in a tab comes before this phone's memory, as a link does, and Replace asks over another account;
         the saved app's own start address may keep a spent key, so there its memory still comes first */
      if(key&&!STANDALONE){ showCode(true); await openHandover({token:key, tab:true}); return; }
      /* a locked phone opens nothing by itself. The door asks for the face or the finger,
         and a key this phone still remembers for that account (one kept before the lock) goes, here and on the site */
      var lk=pkLockAny();
      if(lk){ pkLocked(lk.u); if(opening) opening.hidden=true; gate.hidden=false; lockDoor(lk); pkPrime(); return; }
      /* S3 3.5: a remembered phone draws "Opening your account" while it opens, so nobody starts typing into a door
         that is about to vanish; the door comes back only if it does not open */
      if(remGet()&&opening){ gate.hidden=true; opening.hidden=false; }
      var inNow=await openRemembered();
      if(inNow||session) return;
      if(opening) opening.hidden=true;
      /* S3 fix: a phone still remembered, which the site could not open just now, says so on the door with Try again,
         never on the saved app's code screen, which would send a customer still signed in to Safari for a code */
      var kept=!!remGet(), cm=hk==='code';   /* S9 fix: This device's QR (/app#code) opens on the code, in a browser's words */
      if(APP&&!kept&&(IOS||key||qm||cm)) showCode((!!qm||cm)&&!STANDALONE); else { gate.hidden=false; pkPrime(); }
      if(APP&&qm&&INAPP&&!STANDALONE) csay(tw('code.inapp'),'bad');
      if(key&&!kept) await openHandover({token:key});
    })();
  }
})();
`;
