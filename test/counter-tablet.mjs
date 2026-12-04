/* test/counter-tablet.mjs: THE COUNTER ON A TABLET (12 Oct 2026, Phase 7d of the Counter redesign, his yes of 11 Oct 2026, item 9: "768 to 1079 is tidied: sheets as centred 560px
 * dialogs below 860, the drawer from 860, list beside order from 860 (the same breakpoints as /all); 2-up tiles in the order sheet at 768").
 *
 * jsdom 31 answers media queries for a fixed 1024x768 window, so this reads the page's own stylesheet as rules, by query and selector, and the cascade at a width by answering every
 * width feature for it (`atWidth`). The stylesheet is Salt Admin's too (stmt/page.js PAGE_CSS), whose own tablet rules are all under .adm (test/admin-tablet.mjs): the customer's carry none, and name only
 * what the customer's page draws. Where a rule lands on screen (a dialog 560px wide and centred at 768, the drawer from 861, the list beside the order, the open order's foot above
 * the App bar at 1024x768, no sideways scroll, 44px targets) is the Chromium probe's, and its numbers are in the pull request. Each assertion was proved red by its own mutations
 * (test/counter-tablet.mutations.json, run with tools/section.mjs).
 *   1  the customer's tablet rules exist at their widths, the script's own width follows them, and none is under .adm
 *   2  a sheet of the customer's and one of Salt Admin's are placed alike at 375, 768, 861, 1000 and 1280px
 *   3  the order sheet is the system's dialog (a card at most 560px wide, from the foot of the screen below 720px) and its two ways are one Segment of two equal options, side by side, at 768px and at 861px
 *      (16 Nov 2026, the move to Ambient: the tiles in two columns of the salt- options are the Segment's two options)
 * Every code, name and amount is invented. */
import { JSDOM } from "jsdom";
import { landingPage, SITE_STYLE as PG_SITE_STYLE } from "../stmt/page.js";
import { startAt } from "./counter-b-kit.mjs";
import { envAtZero, answeredOnly } from "./jsdom-answers.mjs";

export async function run({ ok }) {
  const html = landingPage("abcd-efgh", "tablet-nonce", null);
  const all = (html.match(/<style[^>]*>([\s\S]*?)<\/style>/) || [, ""])[1].slice(PG_SITE_STYLE.length);   /* 15 Nov 2026, the move to Ambient: the page's own layer follows Ambient's and the site's */
  const sheet = new JSDOM("<style>" + all + "</style>").window.document.styleSheets[0];
  const sel = (r) => r.selectorText.replace(/\s*,\s*/g, ",");
  const media = [...sheet.cssRules].filter((r) => r.media).map((r) => ({ q: r.media.mediaText.replace(/\s+/g, ""), rules: [...r.cssRules].map((x) => ({ sel: sel(x), css: x.style.cssText })) }));
  const at = (q, s) => media.filter((m) => m.q === q).flatMap((m) => m.rules).filter((r) => r.sel === s).map((r) => r.css).join(" ");

  const DIALOG = "(min-width:768px)and(max-width:859.98px)", DRAWER = "(min-width:860px)and(max-width:1079.98px)", FROM = "(min-width:860px)", BELOW = "(max-width:859.98px)", SHEET = ".salt-sheet:not(.adm)";

  /* THE CUSTOMER'S TABLET RULES EXIST, EACH AT ITS WIDTH, AND NONE IS UNDER .adm */
  /* 16 Nov 2026, the move to Ambient (place D): the Sheets are the system's dialog (a foot sheet, a card from 720px), so the page writes no tablet rule for one */
  const WANT = [
    /* 16 Nov 2026, the move to Ambient: Orders' list beside the open order is the system's split of panes, from the shell's 960px, and the page writes no rule for it (the
       rows that pinned .oplace, .oscreen, .oback and the 860px grid were the page's old layout; the checks below say the place is the system's and the script follows 960px) */
  ];
  const missing = WANT.filter(([, q, s, res]) => { const css = at(q, s); return !css || !res.every((re) => re.test(css)); }).map((w) => w[0]);
  /* the page's own script follows the style: the list is beside an order from 860px, so one is open by itself from there (it was 1080px), and the shell says which place it shows */
  const SCRIPT = [
    ["the script asks for the system's 960px to put an order beside the list", /function oWide\(\)\{ try\{ return !!\(window\.matchMedia&&window\.matchMedia\('\(min-width: 960px\)'\)\.matches\)/],
    ["and draws again when the width crosses it", /var oMq=window\.matchMedia&&window\.matchMedia\('\(min-width: 960px\)'\);/],
    ["the place holds the system's split of panes, the list then the record", /id="oPanes" class="amb-split amb-split--panes"/],
    ["the shell names the place it shows", /tab=t; tabs\.setAttribute\('data-place',t\);/]
  ];
  missing.push(...SCRIPT.filter(([, re]) => !re.test(html)).map((s) => s[0]));
  /* none of Orders waits for the rail's 1080px */
  const rail = media.filter((m) => /1080px|1079[.]98px/.test(m.q) && !/860px/.test(m.q)).flatMap((m) => m.rules.map((r) => r.sel)).filter((s) => /oplace|oscreen|olistcol|oback|pOrder/.test(s));
  /* every rule of the stylesheet at the tablet widths that names a thing the customer's page draws: not one is under .adm (the :not(.adm) that keeps his page's sheets out is the one mention) */
  const OURS = /\.salt-sheet\b|\.oplace|\.oscreen|\.olistcol|\.oback|#pOrder|data-place/;
  const fam = media.filter((m) => /(^|[^0-9.])(768|860)px|(767|859)[.]98px/.test(m.q)).flatMap((m) => m.rules.map((r) => r.sel));
  const ours = fam.flatMap((s) => s.split(",")).filter((s) => OURS.test(s) && !/\.adm\.asheet/.test(s));
  const under = ours.filter((s) => /\.adm\b/.test(s.replace(/:not\(\.adm\)/g, "")));
  ok(!missing.length && !rail.length && ours.length === 0 && !under.length,
    "the customer's page writes no tablet rule: its Sheets are the system's dialog and the list beside the open order is the system's split of panes from 960px, and none is under .adm (" + ours.length
      + " rules; missing: " + (missing.join(" | ") || "none") + "; waiting for the rail: " + (rail.join(" | ") || "none") + "; under .adm: " + (under.join(" | ") || "none") + ")");

  /* THE CASCADE A WIDTH READS. jsdom answers width queries only for its fixed 1024x768 window, so a page's html is rewritten so that every width query is answered for the width read (the phone frame's section does the same),
     and the cascade jsdom runs is then the page's own at that width: a rule, its specificity and the system's rule it beats. */
  const holds = (q, px) => q.split(",").some((one) => { const fs = one.split(/\band\b/).map((s) => s.trim()).filter(Boolean);
    return fs.length > 0 && fs.every((f) => { const x = /^\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)$/.exec(f); return !!x && (x[1] === "min" ? px >= +x[2] : px <= +x[2]); }); });
  /* 04 Dec 2026 (jsdom 31): jsdom now answers a width query for its own fixed 1024px window, so every width feature is answered for the width read,
     one that fails there written as one no window holds (at 375 the 720px card had stood in for the foot sheet Chromium draws); a width or height
     feature in any other form refuses the page, and an env() with no fallback is read at an inset of 0 (test/jsdom-answers.mjs, Fable's review) */
  const atWidth = (h, px) => envAtZero(answeredOnly(h, "atWidth in test/counter-tablet.mjs", ok)).replace(/@media\s*([^{]+)\{/g, (m, q) => (holds(q, px) ? "@media all{"
    : "@media " + q.replace(/\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)/g, (f, k, v) => ((k === "min" ? px >= +v : px <= +v) ? "(min-width: 0px)" : "(max-width: 0px)")) + "{"));
  const PLACE = ["position", "top", "right", "bottom", "left", "width", "max-width", "max-height", "transform", "border-radius"];
  const placed = (win, el) => { const c = win.getComputedStyle(el); return PLACE.map((p) => p + ":" + c.getPropertyValue(p)).join(" "); };
  /* 04 Dec 2026 (jsdom 31, as Chromium): a placement reads its var() resolved, so two sheets read alike even when one restates the system's
     length as its own; each is read again with every token of the page set on it to a length nothing else uses, and a sheet the system's rule
     places moves with them */
  const TOKENS = [...new Set([...html.matchAll(/(--amb-[\w-]+)\s*:/g)].map((m) => m[1]))];
  const placedMoved = (win, el) => { TOKENS.forEach((n, i) => el.style.setProperty(n, (901 + i) + "px")); const v = placed(win, el); TOKENS.forEach((n) => el.style.removeProperty(n)); return v; };

  /* THE TWO PAGES PLACE A SHEET ALIKE: a sheet of the customer's and a sheet of his read the same placement at a phone, a portrait tablet, a landscape tablet and a laptop */
  {
    const WIDTHS = [375, 768, 861, 1000, 1280], owner = landingPage("", "tablet-nonce", { master: "fixture-master", accounts: [] });
    const rows = WIDTHS.map((px) => {
      const a = new JSDOM(atWidth(html, px)), b = new JSDOM(atWidth(owner, px));
      const cs = a.window.document.getElementById("paySheet"), hs = b.window.document.getElementById("vaultSheet");   /* 15 Nov 2026: his look Sheet is gone; the unlock Sheet is his */
      const r = { px, customer: placed(a.window, cs), his: placed(b.window, hs), customerMoved: placedMoved(a.window, cs), hisMoved: placedMoved(b.window, hs) };
      a.window.close(); b.window.close();
      return r;
    });
    /* 16 Nov 2026, the move to Ambient (place D): both pages' Sheets are the system's dialog, so they are placed alike by its own rule: from the foot of a phone, a card in the middle from 720px */
    const at768 = rows.find((r) => r.px === 768).customer;
    const apart = rows.filter((r) => r.customer !== r.his || r.customerMoved !== r.hisMoved);
    /* 16 Nov 2026, Ambient 0.7.7: from 720px a Sheet is Ambient's card in the middle of the window, 480px wide (his 560px of 11 Oct 2026 becomes Ambient's 480) */
    ok(apart.length === 0 && rows.every((r) => r.customerMoved !== r.customer) && /position:fixed/.test(at768) && /max-width:480px/.test(at768) && !/\.salt-sheet:not/.test(html),
      "a sheet of the customer's and one of his are placed alike at 375, 768, 861, 1000 and 1280px, with the system's tokens as they are and moved, by the system's own dialog rule and no rule of the page's: " + JSON.stringify(apart));
  }

  /* THE ORDER SHEET'S TILES ARE TWO UP, and at 768px a dialog holds them: in a sheet as wide as the screen each was 364px, in a dialog of 560px each is 280px at most */
  {
    const C = await import("../tools/stmt-crypto.mjs"), { webcrypto } = await import("node:crypto");
    const u = "abcd-efgh", pass = "fixture-pass-7d3", ck = await C.contentKey("test-secret", u);
    const prices = { week: { label: "21 to 27 Sep 2026", monday: "2026-09-21" }, soon: [],
      products: [{ product: "salt", unit: "unit", basis: "tier", tier: "Gold", sizes: [{ q: 0.5, price: 60 }, { q: 1, price: 110 }, { q: 2.5, price: 250 }] },
        { product: "oil", unit: "unit", basis: "board", tier: null, sizes: [{ q: 1, price: 45 }, { q: 2, price: 85 }] }] };
    const body = { ok: true, wrap: await C.wrapKey(pass, ck), session: "sess-7d3",
      env: await C.encryptWith(ck, JSON.stringify({ statements: [{ issued: "2026-09-01", label: "September", body: "<p>Statement</p>" }] })),
      prices: await C.encryptWith(ck, JSON.stringify(prices)) };
    const read = async (px) => {
      const dom = new JSDOM(atWidth(html, px), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
        try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
        if (!win.TextEncoder) win.TextEncoder = TextEncoder;
        if (!win.TextDecoder) win.TextDecoder = TextDecoder;
        win.scrollTo = () => {};
        try { win.localStorage.setItem("salt-look", "tide"); } catch (e) { /* the look is kept, so its Sheet does not stand over the page this reads */ }
        win.fetch = async (path, init) => {
          const p = String(path), m = (init && init.method) || "GET";
          const j = p === "/open" ? body : (p === "/orders" && m === "GET") ? { ok: true, orders: [], claims: [] } : null;
          return { ok: !!j, status: j ? 200 : 404, json: async () => j || { ok: false } };
        };
      } });
      const w = dom.window, d = w.document;
      try {
        d.getElementById("un").value = u; d.getElementById("pw").value = pass;
        d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
        for (let i = 0; i < 200 && !d.getElementById("oNew"); i++) await new Promise((r) => setTimeout(r, 15));
        if (d.getElementById("oNew")) await startAt(d);   /* plan version 8: a size tapped on Order opens the sheet */
        const box = d.getElementById("osheet"), segs = [...d.querySelectorAll("#osheet .amb-segment")].filter((g) => g.children.length > 1);
        const cs = box ? w.getComputedStyle(box) : null;
        return { box: cs ? ["max-width:" + cs.getPropertyValue("max-width"), "width:" + cs.getPropertyValue("width"), "position:" + cs.getPropertyValue("position")].join(" ") : "",
          segs: segs.map((g) => ({ kids: g.children.length, display: w.getComputedStyle(g).getPropertyValue("display"), grows: [...g.children].map((o) => w.getComputedStyle(o).getPropertyValue("flex-grow")) })) };
      } finally { w.close(); }
    };
    const a = await read(768), b = await read(861);
    /* plan version 8 (03 Nov 2026): the size tiles left the new order's sheet (an amendment's keeps them), so its one grid of two columns is the two ways */
    const two = (r) => r.segs.length >= 1 && r.segs.every((g) => g.kids === 2 && g.display === "flex" && g.grows.every((x) => x === "1"));
    ok(two(a) && two(b) && /max-width:480px/.test(a.box) && /max-width:480px/.test(b.box) && /position:fixed/.test(a.box),
      "the order sheet is the system's dialog, at most 480px (Ambient 0.7.7's card), and its two ways are two equal options side by side at 768px and at 861px: " + JSON.stringify({ a, b }));
  }
}
