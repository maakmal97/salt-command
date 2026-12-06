/* test/admin-unsent.mjs: AN ENTRY THAT WAITS UNCONFIRMED ON THIS PHONE SAYS SO, ON EVERY PLACE AND ON NEEDS YOU (Phase 4c of the Salt Admin redesign, 12 Oct 2026;
 * the plan's retained-send words; docs/STATEMENTS.md "Unsent entries").
 *
 * An entry sent from this phone that the Desk has not confirmed is kept whole on the phone (saltMakerPending:<route>) until it is sent again, updated or discarded. It was
 * found only by opening Record (06 Dec 2026, Vendors part 8: Record is retired, so an entry is shown with its own form, in the forms' sheet, which the banner's Open and the card's Open open). Now one banner over every place says how many and opens them, and each is a To do card on Needs you (his own work, since 22 Oct 2026, so it is
 * counted among the To do cards, which the rail and the lead count); both read the phone's own storage and
 * send nothing, and Send again, Update and send and Discard stay on the entry's own section in Record, in the plan's words. Each check is red under its own mutation
 * (test/admin-unsent.mutations.json, run with tools/section.mjs). What is proved here:
 *   A  the banner: one entry says "1 unsent entry" in the plan's sentence, on every place, on the Action recipe at Soon, with one Open; sending and reading nothing
 *   B  several: it counts them, and Open goes to Record on the part of the oldest, where that entry's section stands; a record that will not read is still one
 *   C  Discard from Record lowers the count and, with the last, takes the banner away, at once
 *   D  the To do cards: a card for each, oldest first, under the Rows chip, counted among the To do cards, each Open going to its own part; the card is the one shape (kind,
 *      who by code, the full sentence to a reader) and the plan's sentence stands in the opened card beside the list from 860px
 *   E  the words: the section in Record says the same sentence, and nothing says retained, immutable, vault or drafter
 * Drawn by the maker harness (test/maker-act.mjs), which keeps one loan unsent on the phone. */
import { richOwnerPage, byAct, slipFixture, answerSheets, formSheetOpen } from "./maker-act.mjs";

const AT_LOAN = "2026-10-10T08:00:00.000Z", AT_PLACE = "2026-10-08T03:30:00.000Z", AT_COUNT = "2026-10-09T05:00:00.000Z";
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const wide = (w) => { w.matchMedia = (q) => ({ matches: /min-width:\s*960px/.test(q) && !/max-width/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {} }); };
const shown = (el) => { for (let e = el; e && e.id !== "roster" && e.tagName !== "BODY"; e = e.parentElement) if (e.hidden) return false; return !!el; };   /* 06 Dec 2026, Vendors part 8: the forms' sheet stands on the body */

/* 15 Nov 2026, the move to Ambient: his places are one tab bar (.amb-tabbar), which Ambient stands up as the rail from 960px */
export async function run({ ok, pageWork }) {
  const fix = await slipFixture();
  const KEEP = "saltMakerPending:";
  /* two more kept entries beside the harness's loan: a map placement (the oldest, on Customers) and a stock count (on Entry) */
  const place = { path: "/all/maker/inputs/place", body: { at: AT_PLACE, places: { "CX1-ZED": [3.1, 101.7, "Pudu"] }, addrVault: fix.places } };
  const count = { path: "/all/maker/inputs/stock-count", body: { at: AT_COUNT, product: "salt", date: "2026-10-09", qty: 12 } };
  const more = [[KEEP + place.path, JSON.stringify(place)], [KEEP + count.path, JSON.stringify(count)]];
  const open = async (retained = [], before) => {
    const p = await richOwnerPage({ pageWork, slip: true, retained, before });
    await p.work.quiet();
    const d = p.d;
    p.tap = async (act, key) => { const c = byAct(d, act, key); if (c) c.click(); await p.work.quiet(); return !!c; };
    p.bar = () => d.getElementById("unsentBar");
    p.where = () => {
      const place = (d.querySelector('.amb-tabbar .place[aria-current="page"]') || { getAttribute: () => ((d.querySelector('.aparts [aria-pressed="true"]') || { parentNode: { getAttribute: () => "" } }).parentNode.getAttribute("data-place")) }).getAttribute("data-m");   /* 05 Dec 2026, Vendors part 5b: Record has no button in the rail, so with none marked the place is the one whose part is pressed */
      const strip = d.querySelector('.aparts[data-place="' + place + '"]');
      const part = strip && (strip.querySelector('[aria-selected="true"], [aria-pressed="true"]') || { getAttribute: () => "" }).getAttribute("data-part");
      return place + (part ? "/" + part : "");
    };
    p.kept = () => Object.keys(p.w.localStorage).filter((k) => k.startsWith(KEEP)).sort();
    p.cards = () => [...d.querySelectorAll('#nlist [data-need^="u:"]')];
    p.sections = () => [...d.querySelectorAll("#makerInputs section.unsent[data-formof]")].filter(shown).map((s) => s.getAttribute("data-key"));
    p.sheet = () => { const f = [...d.querySelectorAll("#makerInputs section[data-form]")].filter(shown).map((s) => s.getAttribute("data-form")); return formSheetOpen(d) ? f.join() : ""; };   /* 06 Dec 2026, Vendors part 8: the form open in the forms' sheet */
    return p;
  };

  /* the banner's words: its title less how long the oldest has waited, and its sentence after the title */
  const what = (card) => card.querySelector(".amb-notice__title").textContent.replace(/ on this phone.*$/, "");
  const why = (card) => card.querySelector(".amb-notice__title").nextSibling.textContent;
  /* A. ONE ENTRY: the banner */
  let p = await open();
  try {
    const d = p.d, bar = p.bar(), card = bar && bar.querySelector(".amb-notice");
    const kept = p.kept(), store = kept.map((k) => p.w.localStorage.getItem(k));
    /* 16 Nov 2026, the move to Ambient (place F) (place F): the banner is Ambient's Notice, its title the count (and how long the oldest has waited), its sentence the plan's, its one quiet pill Open */
    ok(!!bar && shown(bar) && !!card && card.getAttribute("data-sev") === "soon" && /^1 unsent entry on this phone/.test(card.querySelector(".amb-notice__title").textContent)
      && what(card) === "1 unsent entry" && /^A loan you sent on 10 Oct 2026, 16:00 was not confirmed[.] /.test(why(card)),
    "one entry waiting on the phone is a banner on Ambient's Notice: the title '1 unsent entry', and the plan's sentence with its day: " + (card && card.textContent));
    const open1 = byAct(bar, "unsent.open");
    ok(bar.querySelectorAll("button").length === 1 && !!open1 && open1.textContent === "Open" && open1.classList.contains("amb-pill--quiet") && !/salt-/.test(bar.innerHTML),
      "with one control, Open, Ambient's quiet pill, named by its act: " + bar.querySelectorAll("button").length);
    const seen = [];
    for (const place of ["needs", "orders", "customers", "vendors", "shop"]) { await p.tap("nav." + place); seen.push(shown(p.bar()) && !p.bar().hidden); }
    ok(seen.length === 5 && seen.every(Boolean), "it stands on every place: Needs you, Orders, Customers, Vendors and Settings: " + seen.join());
    ok(p.posts.length === 0 && same(p.kept(), kept) && same(p.kept().map((k) => p.w.localStorage.getItem(k)), store),
      "and reading the phone's storage sends nothing and changes none of what is kept: " + JSON.stringify(p.posts));
    await p.tap("nav.needs");
    p.posts.length = 0;
    await p.tap("unsent.open");
    ok(p.sheet() === "loan" && same(p.sections(), ["loan"]) && p.posts.length === 0 && same(p.kept(), kept),
      "Open opens the loan's own form in the forms' sheet, where its Unsent entry section stands above the form, and sends nothing: " + p.sheet() + " " + JSON.stringify(p.sections()));
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.message)); } finally { p.w.close(); }

  /* B. SEVERAL: the count, the oldest, and a record that will not read */
  const broken = [KEEP + "/all/maker/inputs/gift", "{not a record"];
  p = await open(more.concat([broken]));
  try {
    const d = p.d, bar = p.bar(), card = bar.querySelector(".amb-notice");
    ok(shown(bar) && what(card) === "4 unsent entries" && /^They were sent from this phone and not confirmed[.]/.test(why(card)),
      "four kept on the phone (a record that will not read among them) are '4 unsent entries': " + (card && card.textContent));
    await p.tap("unsent.open");
    ok(p.where() === "needs/todo" && !formSheetOpen(d) && p.cards().length === 4,
      "Open, with entries for several forms, goes to Needs you, where each has its own card, so no form hides another: " + p.where() + " " + p.cards().length);
    /* the banner says how long the OLDEST has waited (the placement, the first of the list), which is the age on that entry's own card */
    const bannerAge = card.querySelector(".amb-notice__title").textContent.match(/· (\S+ ?\S*)/), placeCard = p.cards().find((c) => c.getAttribute("data-need") === "u:" + place.path), cardAge = placeCard && t(placeCard.querySelector(".nage"));
    ok(!!bannerAge && !!cardAge && bannerAge[1].replace(/\s+/g, "") === cardAge.replace(/\s+/g, ""), "the banner's age is the oldest entry's, the one list order puts first: " + JSON.stringify([bannerAge && bannerAge[1], cardAge]));
    await p.tap("need.unsent", "u:" + place.path);
    ok(p.sheet() === "place-on-the-map" && same(p.sections(), ["place"]),
      "a card's Open opens the form of its entry, the map placement's, and the section shown there is that entry's: " + p.sheet() + " " + JSON.stringify(p.sections()));
    await p.tap("record.form-back"); await p.tap("need.unsent", "u:/all/maker/inputs/gift");
    ok(same(p.sections(), ["gift"]) && p.sheet() === "gift", "and the others have theirs, the broken one among them: " + JSON.stringify(p.sections()));
    const gift = d.querySelector('#makerInputs section[data-key="gift"]');
    ok(!!gift && /^Unsent entry/.test(gift.textContent) && byAct(gift, "record.retained.cancel") && /cannot be sent|Unexpected|JSON/.test(gift.textContent),
      "a record that will not read is still an entry he can see and discard: " + (gift && gift.textContent.slice(0, 120)));
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.message)); } finally { p.w.close(); }

  /* C. DISCARD lowers the count and takes the banner away with the last, at once */
  p = await open(more);
  try {
    const d = p.d, asked = [];
    answerSheets(p.w, asked, () => true);
    const text = () => (p.bar().hidden ? "" : what(p.bar().querySelector(".amb-notice")));
    ok(text() === "3 unsent entries", "three kept: " + text());
    await p.tap("nav.needs"); await p.tap("need.unsent", "u:" + place.path);
    byAct(d.querySelector('#makerInputs section[data-key="place"]'), "record.retained.cancel").click(); await p.work.quiet();
    ok(text() === "2 unsent entries" && !p.kept().some((k) => /place$/.test(k)), "discarding one in its form's sheet lowers the banner's count at once: " + text() + " " + JSON.stringify(p.kept()));
    for (const k of ["loan", "stock-count"]) { await p.tap("record.form-back"); await p.tap("need.unsent", "u:/all/maker/inputs/" + k); const s = d.querySelector('#makerInputs section[data-key="' + k + '"]'); if (s) { byAct(s, "record.retained.cancel").click(); await p.work.quiet(); } }
    ok(p.kept().length === 0 && p.bar().hidden && p.bar().childElementCount === 0 && asked.length === 3 && asked.every((a) => /Discard this unsent entry/.test(a)),
      "and discarding the last takes the banner away, each discard asked on the page's Sheet: " + JSON.stringify([p.kept(), p.bar().hidden, asked.length]));
    await p.tap("nav.needs");
    ok(p.cards().length === 0 && p.bar().hidden, "Needs you has no unsent card left: " + p.cards().length);
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.message)); } finally { p.w.close(); }

  /* D. THE TO DO CARDS */
  const todo = (p) => [...p.d.querySelectorAll('#nlist section[data-sev="now"] [data-need]')].filter((c) => !c.hasAttribute("data-practice")).length;
  p = await open();
  const base = todo(p);
  p.w.close();
  p = await open(more);
  try {
    const d = p.d, keys = p.cards().map((c) => c.getAttribute("data-need"));
    ok(same(keys, ["u:" + place.path, "u:" + count.path, "u:/all/maker/inputs/loan"]),
      "each kept entry is a To do card, the oldest first (the placement, the count, the loan), in the order of the day it was sent: " + JSON.stringify(keys));
    const words = (c) => ({ sev: c.getAttribute("data-sev"), kind: c.getAttribute("data-kind"), group: (c.closest("section.ngroup") || { getAttribute: () => "" }).getAttribute("data-sev"),
      word: c.querySelector(".nkind").firstChild.textContent, who: t(c.querySelector(".need-who")), code: c.querySelector(".need-who").classList.contains("need-who--code"),
      said: (c.querySelector(".need-tap") || { getAttribute: () => "" }).getAttribute("aria-label"), go: [...c.querySelectorAll(".amb-task__acts button")].map(t).join(), why: !!c.querySelector(".amb-task__text, .need-what") });
    const w = p.cards().map(words);
    ok(w.every((x) => x.sev === "now" && x.group === "now" && x.kind === "rows" && x.word === "Unsent" && x.go === "Open" && !x.why)
      && w[0].who === "This phone" && !w[0].code && w[0].said === "Unsent: This phone, Map placement"
      && w[1].who === "This phone" && w[1].said === "Unsent: This phone, Stock count"
      && w[2].who === "CX1-ZED" && w[2].code && w[2].said === "Unsent: CX1-ZED, Loan",
    "a card is To do, under Rows, the kind Unsent, who by code when the entry names one, what it is read in full to a reader, one Open and no why line: " + JSON.stringify(w));
    const now = todo(p);
    ok(now === base + 2, "they are counted among the To do cards (two more than with the loan alone): " + base + " then " + now);
    ok(+t(d.querySelector('[data-count="needs"]')) === now, "and the rail counts the same: " + t(d.querySelector('[data-count="needs"]')) + " " + now);
    await p.tap("need.kind.orders");
    const underOrders = p.cards().length;
    await p.tap("need.kind.rows");
    ok(underOrders === 0 && p.cards().length === 3, "the Orders chip shows none of them and the Rows chip all three: " + underOrders + " " + p.cards().length);
    await p.tap("need.open", "u:" + place.path);
    ok(p.sheet() === "place-on-the-map" && same(p.sections(), ["place"]), "a card's tap opens its own entry's form: " + p.sheet() + " " + JSON.stringify(p.sections()));
    await p.tap("record.form-back");
    await p.tap("need.unsent", "u:" + count.path);
    ok(p.sheet() === "stock-count" && p.sections().includes("stock-count") && p.posts.length === 0, "and the count's Open opens the Stock count form, sending nothing: " + p.sheet() + " " + JSON.stringify(p.sections()));
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.message)); } finally { p.w.close(); }
  /* D2. from 860px the plan's sentence stands in the opened card, the card itself carrying none */
  p = await open(more, wide);
  try {
    const d = p.d;
    await p.tap("need.open", "u:" + place.path);
    const head = d.querySelector("#nopen .npane");
    ok(!!head && /^A map placement you sent on 08 Oct 2026, 11:30 was not confirmed[.] Open it to send it again, update it or discard it[.]$/.test(t(head.querySelector(".npane__why")))
      && t(head.querySelector(".npane__title")) === "This phone" && !!byAct(d.querySelector("#nrecord"), "need.unsent", "u:" + place.path) && !formSheetOpen(d) && p.posts.length === 0,
    "from 860px a tap opens the card beside the list with the plan's sentence and its Open, going nowhere and sending nothing: " + t(head));
    await p.tap("need.open", "u:" + count.path);
    ok(/^A stock count you sent on 09 Oct 2026, 13:00 was not confirmed[.]/.test(t(d.querySelector("#nopen .npane__why"))), "each card's own sentence: " + t(d.querySelector("#nopen .npane__why")));
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.message)); } finally { p.w.close(); }

  /* E. THE WORDS */
  p = await open();
  try {
    const d = p.d, bar = p.bar();
    await p.tap("unsent.open");
    const loan = d.querySelector('#makerInputs section[data-key="loan"]');
    ok(!!loan && loan.querySelector("h3").textContent === "Unsent entry" && /^A loan you sent on 10 Oct 2026, 16:00 was not confirmed[.] Send it again, or update it first[.]/.test(loan.querySelector("p").textContent)
      && ["record.retained.retry", "record.retained.review", "record.retained.cancel"].map((a) => byAct(loan, a).textContent).join() === "Resend,Update and send,Discard" && byAct(loan, "record.retained.retry").getAttribute("aria-label") === "Send again",
    "the entry's own section says the same sentence and keeps Resend (spoken Send again, 25 Oct 2026), Update and send and Discard: " + (loan && loan.textContent));
    await p.tap("nav.needs");
    const text = bar.textContent + p.cards().map((c) => c.textContent).join(" ");
    ok(text.length > 40 && !/retain|immutable|vault|drafter|canonical|envelope|ciphertext|Worker/i.test(text), "and the banner and the card use none of the page's inner words: " + text);
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.message)); } finally { p.w.close(); }

  /* F. AN ENTRY WHOSE NAME STARTS WITH A VOWEL IS 'An', and one that names nobody is read to this phone */
  const offset = { path: "/all/maker/inputs/offset", body: { at: "2026-10-11T01:00:00.000Z", note: "x" } };
  p = await open([[KEEP + offset.path, JSON.stringify(offset)]], wide);
  try {
    const c = p.d.querySelector('#nlist [data-need="u:' + offset.path + '"]');
    if (c) c.querySelector(".need-tap").click(); await p.work.quiet();
    const why = t(p.d.querySelector("#nopen .npane__why"));
    ok(!!c && /^An offset you sent on 11 Oct 2026, 09:00 was not confirmed[.]/.test(why) && t(c.querySelector(".need-who")) === "This phone",
      "'An' before a word that starts with a vowel, and 'This phone' for an entry that names nobody: " + (c && t(c)) + " | " + why);
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.message)); } finally { p.w.close(); }
}
