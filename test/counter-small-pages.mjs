/* test/counter-small-pages.mjs: THE COUNTER'S SMALL PAGES ON AMBIENT (16 Nov 2026, the move to Ambient, place E). The sign-in link page (the guest board and
 * the join page until 17 Dec 2026, gone with the links), the one-step code screen and the remembered phone's opening each draw only the system's parts (a shell, its hero, rows, a notice,
 * fields, pills) and no class of the salt-ds layer, no style attribute and no brand or product word. The guest pages run no script of the system's.
 * Each check below is proved red by its own mutation (test/counter-small-pages.mutations.json, run with tools/section.mjs). Every code, id and price is invented. */
export async function run({ ok }) {
  const PG = await import("../stmt/page.js"), W = await import("../stmt/words.js"), O = await import("../src/orders.js");
  const { SITE_CSS } = await import("../stmt/statement-css.js");
  const { JSDOM } = await import("jsdom");
  const doc = (h) => new JSDOM(h).window.document;
  const bare = (h) => h.replace(/<style[\s\S]*?<\/style>/g, " ");
  const saltClasses = (d) => [...d.querySelectorAll("[class]")].flatMap((e) => [...e.classList]).filter((c) => /^salt-|^(gate|appmark|panel|pane|lead|gh|salt)$/.test(c));
  const visible = (h) => bare(h).replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  /* 17 Dec 2026: the guest board and the join page went with the links; their pages are gone, and the shut page that answers a handed-out link is in test/counter-shut-404.mjs */
  ok(typeof PG.boardPage === "undefined" && typeof PG.joinPage === "undefined", "the guest board and the join page are gone from the page's builder");

  /* ---- the screens between the door and the account: shells of the system, shown by the page's own script ---- */
  const lh = PG.landingPage("abcd-efgh", "nE4", null), ld = doc(lh);
  const link = ld.getElementById("link"), code = ld.getElementById("codeBox"), opening = ld.getElementById("opening");
  const shell = (e) => !!e && e.hidden && e.classList.contains("amb-shell") && e.getAttribute("data-mood") === "lagoon" && !!e.querySelector(":scope > main.amb-screen > header.amb-hero.amb-hero--compact.amb-mesh");
  ok(shell(link) && shell(code) && shell(opening), "the link page, the code screen and the remembered phone's opening are each one hidden Ambient shell with its hero");
  const rows = [...link.querySelectorAll(".amb-settings .amb-setting")];
  ok(link.querySelector("h1.amb-hero__title").textContent === W.EN["link.h"] && link.querySelector("p#linkLead.amb-hero__sub") && rows.length === 3
    && rows.map((r) => (r.querySelector("use") || { getAttribute: () => "" }).getAttribute("href")).join() === "#amb-home,#amb-tag,#amb-doc" && link.querySelector("h2.amb-settings__head").textContent === W.EN["link.inside"],
    "the link page's hero names the app over the line that says which device it opens, and what is inside is three settings rows, each with its glyph");
  const go = link.querySelector("button#linkGo"), copy = link.querySelector("button#linkCopy"), inapp = link.querySelector("#linkInapp");
  ok(go.classList.contains("amb-pill") && !go.classList.contains("amb-pill--quiet") && copy.classList.contains("amb-pill--quiet") && copy.hidden && link.querySelectorAll(".amb-pill:not(.amb-pill--quiet)").length === 1
    && inapp.hidden && inapp.classList.contains("amb-notice--warn") && inapp.querySelector("#inappIos") && inapp.querySelector("#inappDroid").hidden && link.querySelector("p#linkOnce.amb-field__hint"),
    "Continue is the one solid pill, Copy a quiet one, and an app's own browser is told where to go in a warning notice");
  const field = code.querySelector("input#codeIn"), paste = code.querySelector("button#codePaste");
  ok(code.querySelector("h1#codeH.amb-hero__title") && code.querySelector("p#codeLead.amb-hero__sub") && paste.classList.contains("amb-pill") && !paste.classList.contains("amb-pill--quiet")
    && field.classList.contains("amb-input--code") && field.getAttribute("autocomplete") === "one-time-code" && field.closest("label.amb-field").getAttribute("for") === "codeIn" && !field.hasAttribute("maxlength")
    && code.querySelector("button#codeDoor.amb-pill--quiet") && code.querySelector("p#codeHelp.amb-basis") && code.querySelectorAll(".amb-pill:not(.amb-pill--quiet)").length === 1,
    "the code screen is one solid Paste over the system's one-time code field (one field, no length cut), the other way in a quiet pill, and the help a basis line");
  ok((opening.querySelector("h1.amb-hero__title[role=status]") || {}).textContent === W.EN["open.lead"] && opening.querySelector(".amb-chip--glass").textContent === W.EN["door.app"],
    "the remembered phone's opening is its one line in a hero under the app's name");
  const mine = [link, code, opening].map((e) => ({ salt: saltClasses(doc(e.outerHTML)), style: /\bstyle=/.test(e.outerHTML) }));
  ok(mine.every((m) => !m.salt.length && !m.style), "none of the three draws a class of the older layer or a style attribute: " + JSON.stringify(mine));

  /* ---- the code screen carried into the signed-out Sheet is the form's own box ---- */
  const css = SITE_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
  ok(/\.amb-sheet #codeBox \.amb-hero \{ display: none; \}/.test(css) && /\.amb-sheet #codeBox \{ height: auto; overflow: visible;/.test(css) && /\.amb-sheet #codeBox > main \{ position: static;/.test(css),
    "in the Sheet the code screen gives up its hero and its screen height, the Sheet's title standing above it");
}
