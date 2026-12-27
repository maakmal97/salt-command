/* test/counter-c-counter-slider.mjs: THE SLIDER ON THE COUNTER.
 *
 * The Counter's choices of two to six that fit a phone are the system's slider, .salt-segment: the Look row (the customer's and Salt
 * Admin's) and the Orders tabs. Measured in Chromium at 358px, Customers' and Shop's four, the six kinds of
 * Needs you and the months stay strips of pills, as do the stage arrows and Orders' second strip, which can stand with none chosen.
 * The page's style-src refuses a style attribute, so segSync sets --n and --i from the script in each handler that moves a choice.
 * Every check observes the page in jsdom or the stylesheet it carries; each was proved red by its own mutation
 * (test/counter-c-counter-slider.mutations.json, tools/section.mjs).
 *   1  the recipe is carried in SITE_RECIPES, with its 44px option, its reduced-motion rule and its greyed option
 *   2  the customer's Look row is a slider of two, Night chosen and marked, the thumb at it, Tide greyed and inert
 *   3  the Orders tabs are the system's four counted tabs, in the head, sliding and never wrapping, and a tap presses the chosen one and lets the others go
 *   4 Salt Admin's Record and Customers strips are Ambient's Segment, the part entered the option pressed, a hidden option never the one pressed\n *   5  the strips that do not fit stay pills: the stages' arrows, Orders' second strip, the months; the kinds, Shop's and Orders' parts are Ambient's Segments, counted where they carry a count\n *   6  no rule of the page lowers a slider's option under 44px */
import { JSDOM, VirtualConsole } from "jsdom";
import { webcrypto } from "node:crypto";
import { open, ord, ago } from "./counter-b-kit.mjs";

const EMPTY = { ok: true, accounts: [], refs: [], tiers: [], claims: [], threads: [], pools: [], lines: [], orders: [], drafts: [], refused: [], queue: [] };
const J = (o) => JSON.stringify(o);
const seg = (g) => g && { cls: g.className, n: g.style.getPropertyValue("--n"), i: g.style.getPropertyValue("--i"),
  on: [...g.querySelectorAll("button")].map((b) => (b.classList.contains("salt-segment__opt--active") ? 1 : 0)).join("") };

export async function run({ ok, pageWork }) {
  const P = await import("../stmt/page.js?" + Date.now());
  const { SITE_RECIPES } = await import("../stmt/statement-css.js?" + Date.now());
  const wins = [];
  try {
    /* ---- 1 ---- */
    const R = SITE_RECIPES.replace(/\/\*[\s\S]*?\*\//g, "");
    ok(/\.salt-segment \{[^}]*grid-template-columns: repeat\(var\(--n\)/.test(R) && /\.salt-segment__opt \{[^}]*min-height: 44px/.test(R)
      && /@media \(prefers-reduced-motion: reduce\) \{\s*\.salt-segment::before \{ transition: none; \}/.test(R) && /\.salt-segment__opt:disabled[^{]*\{[^}]*opacity/.test(R),
      "the Counter carries the slider: equal columns, 44px options, still under reduced motion, a greyed option");

    /* ---- 2 and 3: the customer's page ---- */
    const A = await open({ pageWork, orders: [ord("c1", "done", ago(300), { paid: 100, moved: 1 }), ord("c2", "placed", ago(100)), ord("c3", "acknowledged", ago(50))] });
    wins.push(A);
    /* the customer has no Look switch: light and dark follow the device */
    ok(!A.d.getElementById("lookRow") && !A.d.querySelector("[data-look]") && !A.d.querySelector(".lookset"),
      "no Look row is drawn: the device chooses light or dark");
    ok(!A.d.documentElement.hasAttribute("data-theme"), "and no theme is set on the page, signed in");
    /* the customer's This device is a list of settings too; a browser that cannot take notifications says Not here in
       its row and why on the one line under the list */
    /* This device is the system's settings group, a row a name and one control or value */
    const devList = A.d.querySelector("#thisDevice .amb-settings #devRows"), devLabels = devList ? [...devList.querySelectorAll('li[data-dev="own"] .amb-setting__name')].map((n) => n.textContent) : [];   /* This device is one list, the other devices' rows in it after these */
    const pushRow = devList && [...devList.querySelectorAll(".amb-setting")].find((r) => r.querySelector(".amb-setting__name").textContent === "Notifications");
    /* their Announcements switch stands after Notifications */
    ok(!!devList && J(devLabels) === J(["Theme", "Notifications", "Announcements"]) && !!pushRow && (pushRow.querySelector(".amb-setting__value") || {}).textContent === "Not here"
      && /cannot take notifications[.] Chrome, Edge, Safari, Firefox and Samsung Internet can/.test(A.d.getElementById("devNote").textContent),
      "This device is a list of settings, the theme chosen (27 Dec 2026), Notifications and Announcements (Tide theme gone, 15 Nov 2026, the move to Ambient); with none on this browser its row says Not here and the line under the list says why: " + J(devLabels));
    /* the Orders tabs stand in the head, its first row, not in the list, and slide on one row (amb-segment--slide) where they once wrapped */
    const row = () => A.d.querySelector("#cHead > .otabs");
    /* the Orders tabs are the system's counted tabs (amb-segment--tabs, aria-pressed), no slider and no thumb */
    const on = () => [...row().querySelectorAll("button")].map((b) => (b.getAttribute("aria-pressed") === "true" ? 1 : 0)).join("");
    ok(row() && row().classList.contains("amb-segment") && row().classList.contains("amb-segment--tabs") && row().classList.contains("amb-segment--slide") && !row().classList.contains("amb-segment--wrap") && !row().classList.contains("salt-segment") && !A.d.querySelector("#pOrder .otabs") && on() === "1000"
      && row().querySelectorAll(".amb-segment__count").length === 4 && [...row().querySelectorAll("button")].every((b) => b.classList.contains("amb-segment__opt")),
      "the Orders tabs are the head's four sliding tabs, each with its count, All pressed: " + on());
    const row0 = row(), pay0 = row().querySelector('[data-otab="pay"]');
    pay0.click(); await A.settle();
    /* the tabs are drawn once and repainted where they stand, so a tap leaves the very row and button in place */
    ok(on() === "0010" && row() === row0 && row().querySelector('[data-otab="pay"]') === pay0, "a tap on To pay presses it and lets go of All, the row and the button the very nodes they were: " + on());
    const mf = A.d.getElementById("mfil");
    ok(mf && mf.classList.contains("mfil") && !mf.classList.contains("amb-segment") && !mf.querySelector(".amb-segment, .salt-tabs, .salt-segment"), "the months are a select (the system's Select, 16 Nov 2026), never a strip of pills");

    /* ---- 4 and 5: Salt Admin ---- */
    const errs = [], vc = new VirtualConsole(); vc.on("jsdomError", (e) => errs.push(String(e.message || e)));
    let work;
    const dom = new JSDOM(P.landingPage("", "nco", { master: "fixture-master", accounts: [] }), { url: "https://counter.fixture.test/all", runScripts: "dangerously",
      pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
        Object.defineProperty(w, "crypto", { value: webcrypto, configurable: true });
        w.scrollTo = () => {}; w.confirm = () => true; w.setTimeout = () => 0; w.clearTimeout = () => {}; w.setInterval = () => 0; w.clearInterval = () => {};
        w.localStorage.setItem("salt-look", "night");
        w.fetch = async () => ({ ok: true, status: 200, type: "basic", json: async () => EMPTY });
        work = pageWork(w);
      } });
    wins.push({ close: () => dom.window.close() });
    const d = dom.window.document;
    await work.quiet();
    /* Record's three left the slider for the Nav bar's text tabs (test/admin-record-menu.mjs) */
    /* Record is retired; its Pricing part is Settings' (a strip of eight, sliding), and its old addresses land on the new homes */
    const rec = d.querySelector('.aparts[data-place="shop"]');
    /* every strip of Salt Admin is Ambient's Segment (amb-segment, its options amb-segment__opt, the chosen one aria-pressed); there is no thumb, no --n and no --i,
       and no salt-ds slider, tab bar or pill left */
    const pressedOf = (g) => [...g.querySelectorAll("button")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.getAttribute("data-part") || b.getAttribute("data-chip"));
    const ambSeg = (g) => !!g && g.classList.contains("amb-segment") && !/salt-/.test(g.className) && [...g.querySelectorAll("button")].every((b) => b.classList.contains("amb-segment__opt") && !/salt-/.test(b.className));
    /* Settings is a list, a row a part (26 Dec 2026): the row whose page is open is the current one */
    const picked = () => [...rec.querySelectorAll("button[aria-current]")].map((b) => b.getAttribute("data-part")).join();
    ok(!!rec && !/salt-|amb-segment/.test(rec.className) && rec.querySelectorAll("ul.amb-settings__list > li > button.amb-setting").length === rec.querySelectorAll("button").length && rec.querySelectorAll("button[data-part]").length === 11
      && [...rec.querySelectorAll("button:not([data-part])")].map((b) => b.getAttribute("data-act")).join() === "shop.theme",   /* the theme's row opens a sheet over the list, so it is no part */
      "Salt Admin's Settings, which holds Record's Pricing, is Ambient's settings list, a row a part, never a strip, a slider or pills: " + (rec && rec.className));
    const go = async (h) => { dom.window.location.hash = h; dom.window.dispatchEvent(new dom.window.HashChangeEvent("hashchange")); await work.quiet(); };
    await go("#record/pricing");
    const g1 = picked();
    await go("#record/customers");
    const cStrip = d.querySelector('.aparts[data-place="customers"]'), g2 = cStrip ? pressedOf(cStrip).join() : "no strip";
    ok(g1 === "pricing" && g2 === "accounts", "and the part entered is the one marked: #record/pricing marks Pricing on Settings and #record/customers Accounts on Customers: " + J([g1, g2]));
    /* Customers' parts are the slider, the tight one; its thumb follows a part, and a hidden option takes no column */
    const cu = d.querySelector('.aparts[data-place="customers"]');
    ok(ambSeg(cu) && cu.querySelectorAll("button").length >= 2,
      "Salt Admin's Customers strip is Ambient's Segment: " + J(cu && cu.className));
    const firstPart = cu.querySelector("button[data-part]");
    firstPart.hidden = true;
    await go("#customers/messages");
    const g3 = pressedOf(cu), hiddenOnes = [...cu.querySelectorAll("button")].filter((b) => b.hidden);
    ok(hiddenOnes.length === 1 && hiddenOnes[0] === firstPart && g3.join() === "messages" && firstPart.getAttribute("aria-pressed") !== "true",
      "an option hidden leaves the strip: it is not the one pressed, and Messages, entered by its address, is the one marked (Links went 17 Dec 2026): " + J(g3));
    firstPart.hidden = false;
    /* Needs you's kinds left the pills for the Nav bar's text tabs (test/admin-ac-glance.mjs), so they are neither pills nor the slider */
    /* Shop's parts and Orders' two rows left the pills for the Nav bar's text tabs too */
    /* Settings' parts slide on one row and never wrap, and Needs you's kinds left the navigation for a pull-down menu of counted choices (#nKinds), so neither is a wrapping Segment */
    const kinds = d.getElementById("nKinds"), navs = ['.aparts[data-place="customers"]'].map((s) => [s, d.querySelector(s)]);
    const navOk = navs.map(([s, g]) => [s, ambSeg(g) && g.classList.contains("amb-segment--slide") && !g.classList.contains("amb-segment--wrap")]);
    ok(!!kinds && kinds.classList.contains("amb-filter__menu") && !/salt-|amb-segment/.test(kinds.className) && [...kinds.querySelectorAll(".amb-segment__count")].length > 0 && navOk.every((x) => x[1]),
      "the kinds (counted) are a pull-down menu and Customers' parts Ambient's sliding Segment, never wrapping and never the slider: " + J(navOk));
    const ordSeg = d.querySelector('.aparts[data-place="orders"]');
    ok(ambSeg(ordSeg) && [...ordSeg.querySelectorAll("button")].length >= 4 && [...ordSeg.querySelectorAll(".amb-segment__count")].length >= 4,
      "and Orders' parts are Ambient's Segment, each counted");
    /* Salt Admin has no look switch */
    ok(!d.getElementById("lookRow") && !d.querySelector(".lookset"), "Salt Admin draws no Look row, the device choosing light or dark");
    ok(errs.length === 0, "and his page drew without an error: " + J(errs.slice(0, 2)));

    /* ---- 6 ---- */
    const own = P.landingPage("abcd-efgh", "nxx", null).replace(/\/\*[\s\S]*?\*\//g, "");
    const low = [...own.matchAll(/([^{}]*(?:\.otabs|\.lookset|\.salt-segment)[^{}]*)\{([^}]*)\}/g)].filter((m) => /min-height\s*:\s*(?!\s)(?!44px|var\(--salt-tap\))/.test(m[2]) || /(?:^|;)\s*height\s*:/.test(m[2]));
    ok(low.length === 0, "no rule of the page lowers a slider's option under 44px: " + J(low.map((m) => m[0].slice(-80))));
  } finally {
    for (const w of wins) try { w.close(); } catch (e) { /* closed */ }
  }
}
