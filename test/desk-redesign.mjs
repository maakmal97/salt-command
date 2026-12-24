/* test/desk-redesign.mjs: THE DESK'S REDESIGN ON AMBIENT. The Desk must read as one system in Chromium at
 * 390 (touch), 1180, 1440 and 1920, light and dark: no spaced capital labels or mono figures beside Ambient's own
 * voice, no flat cards beside Ambient's panes, no fold with a triangle of the browser's, no cut day on a phone ledger, no
 * 9px mono chart or log axis whose names stand on each other, and no status row whose counts cannot be told apart. Every
 * figure and road is kept; only how they are drawn differs. jsdom lays nothing out, so each rule is read as the master carries it (the Desk's
 * layer blocks) and each piece of markup as the Desk draws it on the frozen book; the measured pages are the Chromium probe's.
 *   R1  every fold is Ambient's fold: its head, its title a heading, its chevron last (no triangle of the browser's)
 *   R2  a chart's words are the page's own face at 12px, never mono, and no chart states a size under 12px
 *   R3  a log axis names its 1, 2 and 5 only, on both charts that draw one
 *   R4  the ledger's filters are Ambient's fields, each named for a reader
 *   R5  the cash table's figures are marked as figures, so none wraps inside its sum
 *   R6  a second line under a table's figure is Ambient's (amb-table__sub)
 *   R7  Coverage: a place in a table is Ambient's reference link, and Play is a quiet pill
 *   R8  the voice: mono for codes alone (and the speed readout he copies); a figure in a table is the page's face with tabular numbers
 *   R9  the ledger: the party's track gives way so the State stays on the page, a phone's line is stacked whole, and the four-track tier
 *       between them holds a book's name and a part paid's "of" line
 *   R10 the panes: an associate's card is padded at its sides when shut, a tile inside a card is a well, findings stand at the card's edge,
 *       and every card on a page is Ambient's pane (the layer restates none)
 *   R11 the rows: to-dos fill the width in columns, the book switch wraps from 960px and slides under it, Coverage's From and To stand as
 *       a pair, and a heading carries no rule beside it
 *   R12 Coverage's switches wrap on a phone, a tone on a qualifier is drawn, an h3's qualifier is small
 *   R13 Financials' statement: Ambient's figures table inside a card that measures itself, one group of columns beside the year wherever
 *       the card is narrower than all thirteen, each result Ambient's subtotal, and stacked on a phone without the Desk's own rules
 * Every assertion is red under its own mutation (test/desk-redesign.mutations.json). */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openMaster } from "../tools/payload.mjs";

const J = JSON.stringify, REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const squeeze = (x) => x.replace(/\s+/g, "");

/* the Desk's layer blocks as the master carries them, comments out, read as rules: { at: the at-rule it stands in or "", sel, body }, each
   with its white space taken out, so a rule spelt with spaces (kit.css) and one without (base.css) are found the same way */
function layerRules(m) {
  const blocks = [...m.matchAll(/\/\* ==== DESIGN desk [a-z0-9-]+: generated[\s\S]*?\/\* ==== END DESIGN desk [a-z0-9-]+ ==== \*\//g)].map((x) => x[0]);
  const css = blocks.join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [];
  const walk = (text, at) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf("{", i);
      if (open < 0) break;
      let d = 1, j = open + 1;
      for (; j < text.length && d; j++) d += text[j] === "{" ? 1 : text[j] === "}" ? -1 : 0;
      const head = text.slice(i, open).trim(), body = text.slice(open + 1, j - 1);
      if (head.startsWith("@")) { if (/^@(media|container|supports)/.test(head)) walk(body, squeeze(head)); }
      else rules.push({ at, sel: head.replace(/\s*([,>+~])\s*/g, "$1").replace(/\s+/g, " "), body: squeeze(body) });
      i = j;
    }
  };
  walk(css, "");
  return { blocks: blocks.length, rules, of: (sel, at = "") => rules.filter((r) => r.at === at && r.sel === sel).map((r) => r.body).join(";") };
}

export async function run({ ok }) {
  const m = readFileSync(process.env.SALT_MASTER || join(REPO, "master", "salt_command.html"), "utf8");
  const { blocks, rules, of } = layerRules(m);
  /* a matchMedia whose answers the test sets and whose listeners it can call, in place of the payload's (which says no to every query) */
  const mqs = {};
  const { w } = await openMaster(undefined, { before(win) {
    win.matchMedia = (q) => mqs[q] || (mqs[q] = { media: q, matches: false, ls: [], addEventListener(t, f) { this.ls.push(f); }, removeEventListener() {}, addListener(f) { this.ls.push(f); }, removeListener() {} });
  } });
  try {
    const d = w.document, E = (s) => w.eval(s);
    const parts = E("Object.keys(builders)");
    const drawn = Object.fromEntries(parts.map((p) => { const el = d.createElement("div"); el.innerHTML = String(E(`builders[${J(p)}]()`)); return [p, el]; }));
    const all = (q) => parts.flatMap((p) => [...drawn[p].querySelectorAll(q)].map((el) => ({ p, el })));
    const say = (x) => x.el.outerHTML.replace(/\s+/g, " ").slice(0, 90);

    /* R1 */
    const folds = all("details.obsec");
    const plain = folds.filter(({ el }) => {
      const s = el.querySelector(":scope > summary"), last = s && s.lastElementChild;
      return !(el.matches(".amb-disclose.amb-disclose--fold") && s && s.matches(".amb-disclose__head") && s.querySelector(":scope > :is(h2,h3).amb-disclose__title")
        && last && last.matches("svg.amb-icon.amb-disclose__mark") && (last.querySelector("use") || { getAttribute: () => "" }).getAttribute("href") === "#amb-chevron");
    });
    ok(folds.length >= 40 && plain.length === 0,
      "R1 every fold the Desk draws is Ambient's fold, its head, its title a heading and its chevron last: " + J([folds.length, plain.map((x) => x.p + ": " + say(x)).slice(0, 3)]));

    /* R2: chartTheme is driven against a stand-in for the library (jsdom loads none), so what it tells every chart is what is read */
    const told = JSON.parse(String(E(`(function(){
      var keep=window.Chart;
      window.Chart={defaults:{font:{},animation:{},plugins:{tooltip:{},legend:{labels:{}}},elements:{line:{},point:{}}}};
      try{chartTheme();var D=Chart.defaults;return JSON.stringify({family:D.font.family,size:D.font.size,title:D.plugins.tooltip.titleFont,body:D.plugins.tooltip.bodyFont,page:tokenRead('--amb-font'),mono:tokenRead('--amb-font-mono')});}
      finally{window.Chart=keep;}})()`)));
    ok(!!told.page && told.family === told.page && told.family !== told.mono && told.size === 12 && told.title.size === 12 && told.body.size === 12,
      "R2.1 every chart is told the page's own face at 12px, its tooltip too, and never mono: " + J(told));
    const script = m.slice(m.indexOf("</style>"));
    const sizes = [...script.matchAll(/[fF]ont:\{[^{}]*?size:(\d+(?:\.\d+)?)/g)].map((x) => +x[1]);
    ok(sizes.length >= 30 && sizes.every((n) => n >= 12), "R2.2 no chart states a size under Ambient's 12px floor: " + J([sizes.length, sizes.filter((n) => n < 12)]));

    /* R3 */
    /* the review's L4: a tick the library works out is a float (a 2 with a ten-billionth of dust on it is a 2, and reads "2 unit"), and one
       just off (1.04) is no name. The dust is written as a sum: the suite refuses a run of ten digits in a tracked file */
    const DUST = 1e-10;
    const ticks = [0.1, 0.2, 0.3, 0.5, 0.6, 0.9, 1, 2, 3, 5, 7, 10, 20, 50, 90, 100, 2 + DUST, 0.5 + DUST, 1.04, 0, -1, NaN, Infinity].map((v) => String(w.logUnit(v)));
    ok(J(ticks) === J(["0.1 unit", "0.2 unit", "", "0.5 unit", "", "", "1 unit", "2 unit", "", "5 unit", "", "10 unit", "20 unit", "50 unit", "", "100 unit", "2 unit", "0.5 unit", "", "", "", "", ""]),
      "R3.1 a log axis names the 1, the 2 and the 5 of each decade and no other tick, a float's dust aside: " + J(ticks));
    const logs = [...script.matchAll(/\{type:'logarithmic'[^\n]*/g)].map((x) => /^\{type:'logarithmic',grid:\{[^{}]*\},ticks:\{[^{}]*callback:logUnit[^{}]*\}/.test(x[0]));
    ok(logs.length === 2 && logs.every(Boolean), "R3.2 both charts that draw a log axis name its ticks so: " + J(logs));

    /* R4 */
    const filters = ["ledQ", "ledState", "ledParty", "ledMonth", "ledProduct"].map((id) => { const x = drawn.ledger.querySelector("#" + id); return x ? [id, x.classList.contains("amb-input"), x.getAttribute("aria-label") || ""] : [id, null, ""]; });
    ok(filters.every((f) => f[1] === true), "R4.1 each of the ledger's five filters is Ambient's field: " + J(filters));
    ok(filters.every((f) => f[2].length > 2) && new Set(filters.map((f) => f[2])).size === 5, "R4.2 and each is named for a reader, no two alike: " + J(filters));

    /* R5 */
    const cash = d.createElement("div");
    cash.innerHTML = String(E("consoCashBlock()"));
    const sums = [...cash.querySelectorAll("table.amb-table tbody tr")].map((r) => [r.children[0].textContent.trim(), r.children[1].classList.contains("mono")]);
    ok(sums.length >= 3 && sums.some((s) => s[0] === "Trading net") && sums.every((s) => s[1]), "R5 every sum in the cash table is marked as a figure, the net too: " + J(sums));

    /* R6 */
    const seconds = all("td > div.dsm"), bare = seconds.filter(({ el }) => !el.classList.contains("amb-table__sub"));
    ok(seconds.length >= 60 && bare.length === 0, "R6 a second line under a table's figure is Ambient's own: " + J([seconds.length, bare.map((x) => x.p + ": " + say(x)).slice(0, 3)]));

    /* R7 */
    const places = [...drawn.map.querySelectorAll("td button.navlink")], play = drawn.map.querySelector(".mapplay");
    ok(places.length >= 5 && places.every((b) => b.classList.contains("amb-ref") && !b.classList.contains("amb-pill")),
      "R7.1 a place in Coverage's table is Ambient's reference link: " + J([places.length, places.filter((b) => !b.classList.contains("amb-ref")).length]));
    ok(!!play && play.matches(".amb-pill.amb-pill--sm.amb-pill--quiet"), "R7.2 Play by month is a quiet pill, so the map's one filled pill is the way back: " + (play && play.className));

    /* R8 */
    const codes = of(".mono,.ecode,.eref,.lrow .lparty,.ordline"), monos = rules.filter((r) => /font-family:var\(--amb-font-mono\)/.test(r.body)).map((r) => r.sel);
    ok(blocks >= 5 && /^font-family:var\(--amb-font-mono\);?$/.test(codes) && monos.every((s) => /^(\.mono|\.ecode|\.eref|\.lrow \.lparty|\.mono,\.ecode,\.eref,\.lrow \.lparty,\.ordline|\.perf-text)$/.test(s)),
      "R8.1 mono is for codes alone in the Desk's layers (and the speed readout he copies): " + J(monos));
    /* the review's M3: the first pass also gave the figure the cell's size (font-size:inherit), so a statement's sums drew at 15px beside
       13px labels. A figure keeps the size its table sets; the 12px of a code is for a code outside a table's cell */
    const fig = of("td.mono:not(.l)"), code = of(".mono:where(:not(td,th))"), sized = rules.filter((r) => /(^|,)\s*(td|th|:is\(td,th\))[^,]*\.mono/.test(r.sel) && /font-size:/.test(r.body)).map((r) => r.sel);
    ok(/font-family:inherit/.test(fig) && /font-variant-numeric:tabular-nums/.test(fig) && !/--amb-font-mono/.test(fig) && sized.length === 0 && !/font-size/.test(of(".mono")) && /^font-size:12px;?$/.test(code),
      "R8.2 a figure in a table is the page's own face with tabular numbers at its table's own size, and a code outside one is 12px: " + J([fig, sized, code]));

    /* R9 */
    const wide = rules.filter((r) => r.at === "" && /^\.lrow,\.lmove,\.lhead$|^\.lrow,\.lhead,\.lmove$|\.lrow/.test(r.sel) && /grid-template-columns:var\(--lc-e\)/.test(r.body)).map((r) => r.body);
    ok(wide.length >= 1 && wide.every((b) => /minmax\(min\(var\(--lc-party\),5\.5rem\),1fr\)/.test(b)) && /white-space:normal/.test(of(".lrow .lc-party")),
      "R9.1 the party's track gives way and its name wraps, so the State stays on the page beside the rail: " + J([wide.map((b) => (b.match(/grid-template-columns:[^;]*/) || [""])[0]), of(".lrow .lc-party")]));
    const phone = of(".ledwrap .lrow", "@containerledger(max-width:479px)");
    ok(/grid-template-areas:"grpgrpstate""qtypricetot"/.test(phone) && /grid-template-columns:autominmax\(0,1fr\)auto/.test(phone),
      "R9.2 under 480px of its own width an order's line is stacked whole, who and when over the figures: " + phone.slice(0, 160));
    /* the review's L1 and L2, measured in Chromium at fifteen widths (the handover's matrix): the four-track tier runs to 831px of the
       ledger, its second track holds a book's name, and a part paid's "of" line stands under its figure */
    const TIER = "@containerledger(max-width:831px)", four = of(".lrow,.lmove,.lhead", TIER), ofl = of(".lrow .lcol.ctot .lof", TIER);
    ok(/grid-template-columns:56px104pxminmax\(60px,1fr\)108px/.test(four) && /display:block/.test(ofl) && /margin-left:0/.test(ofl),
      "R9.3 between a phone and the eight tracks, four tracks to 831px: 104px for a book's name, and \"of 650\" under its figure: " + J([four.slice(0, 80), ofl]));

    /* R10 */
    const shut = of("details.rcard"), opened = of("details.rcard[open]");
    ok(/padding:0var\(--amb-space-4\)/.test(shut) && /padding-bottom:var\(--amb-space-4\)/.test(opened), "R10.1 an associate's card is padded at its sides shut and at its foot open: " + J([shut, opened]));
    const well = of(".desk :is(.card,.pend,details.rcard) .amb-tile");
    ok(/background:var\(--amb-well\)/.test(well) && /box-shadow:none/.test(well) && /border-color:transparent/.test(well), "R10.2 a tile inside a card is a well, with no edge or shadow of its own: " + well);
    ok(/padding-inline:0/.test(of(".desk .insight.amb-prose")), "R10.3 a card's findings stand at the card's edge, not 16px inside it: " + of(".desk .insight.amb-prose"));
    /* the review's M6 (rule 6, the parts are used, not restated): every card a page stands on is Ambient's pane beside its own hook */
    const CARD = ".card,.chartbox,.pend,details.rcard,.apcal,.apside,.ledsum";
    const cards = all(CARD).filter(({ el }) => !el.parentElement.closest(CARD)), flat = cards.filter(({ el }) => !el.classList.contains("amb-pane"));
    ok(cards.length >= 40 && flat.length === 0, "R10.4 every card a page stands on is Ambient's pane: " + J([cards.length, flat.map((x) => x.p + ": " + say(x)).slice(0, 3)]));

    /* R11 */
    /* the to-dos are rows on one card, so the 26rem columns are gone; the card stands at the column's edge
       and what a row opens takes the row's whole width under it */
    ok(/margin-inline:0/.test(of(".desk .acts.amb-list--card")) && /flex-wrap:wrap/.test(of(".desk .acts>.amb-row")) && /flex:10100%/.test(of(".desk .acts .actmore"))
      && /grid-template-columns:repeat\(auto-fill,minmax\(min\(26rem,100%\),1fr\)\)/.test(of(".desk .acts.amb-stack")) && /display:block/.test(of(".desk .acts .amb-row__title")),
      "R11.1 to-dos are rows on a card at the column's edge, a title whole, what a row opens under it; Stock's call card keeps its 26rem column: " + J([of(".desk .acts.amb-list--card"), of(".desk .acts>.amb-row"), of(".desk .acts .actmore"), of(".desk .acts.amb-stack")]));
    /* the review's M1: the first pass made the switch slide at every width, so a laptop hid the books past the fourth behind a cut. From
       960px it wraps, every book on the page; under it it slides; and a window that crosses 960px is drawn again */
    const SW = "(min-width:960px)";
    const swOf = () => { const el = d.createElement("div"); el.innerHTML = String(E("builders.financials()")); const sw = el.querySelector(".prodsw"); return sw ? [sw.classList.contains("amb-segment--wrap"), sw.classList.contains("amb-segment--slide"), sw.querySelectorAll(".amb-segment__opt").length] : null; };
    const live = () => { const sw = d.querySelector(".sec.on .prodsw"); return sw ? [...sw.classList].filter((c) => /^amb-segment--/.test(c)).join(" ") : ""; };
    const narrow = swOf();
    E("switchTab('financials')");
    const was = live();
    mqs[SW].matches = true;
    const broad = swOf();
    mqs[SW].ls.forEach((f) => f({ matches: true, media: SW }));
    await new Promise((r) => w.setTimeout(r, 40));
    const now = live();
    mqs[SW].matches = false;
    ok(/width:fit-content/.test(of(".desk .prodsw")) && /max-width:100%/.test(of(".desk .prodsw")) && !!narrow && !!broad && narrow[2] >= 2 && broad[2] === narrow[2]
      && J(narrow.slice(0, 2)) === "[false,true]" && J(broad.slice(0, 2)) === "[true,false]" && was === "amb-segment--slide" && now === "amb-segment--wrap",
      "R11.2 the book switch is as wide as its books; from 960px it wraps with every book on the page, under it it slides, and crossing 960px draws it again: " + J([of(".desk .prodsw"), narrow, broad, was, now]));
    const brk = of(".desk .mapperiod::after"), lab = of(".desk .mapperiod>label");
    ok(/flex:00100%/.test(brk) && /order:1/.test(brk) && /order:2/.test(lab), "R11.3 Coverage's From and To stand as a pair on a line of their own: " + J([brk, lab]));
    const ruled = all(":is(h2,h3) .rule");
    ok(ruled.length === 0 && !/<span class="rule">/.test(m) && all("h2").length >= 20, "R11.4 a heading carries no rule beside it, drawn or hidden: " + J([all("h2").length, ruled.map(say).slice(0, 3)]));

    /* R12: the review's Mediums on words */
    /* the row wraps, and so does the run of other books inside it: with six other books that run is 668px on one line, and a run that cannot
       shrink or wrap stood 302px past a 390px screen (after rice's variants joined the books). A rule that keeps the
       run on one line, by any selector, is refused, so the old shared rule cannot come back unseen */
    const scope = of(".pscope"), others = of(".pbadgeo"), metric = drawn.map.querySelector(".mapmetric");
    const oneLine = rules.filter((r) => r.sel.split(",").some((x) => /\.pbadgeo$/.test(x.trim())) && /flex:none|flex-wrap:nowrap|white-space:nowrap|flex-shrink:0/.test(r.body)).map((r) => r.sel);
    ok(/flex-wrap:wrap/.test(scope) && !/overflow/.test(scope) && /flex-wrap:wrap/.test(others) && /min-width:0/.test(others) && oneLine.length === 0
      && !!metric && metric.classList.contains("dfwrap"),
      "R12.1 Coverage's other books and its measure wrap on a phone, none cut at the page's edge: " + J([scope, others, oneLine, metric && metric.className]));
    const toned = rules.filter((r) => /color:/.test(";" + r.body.replace(/[a-z-]+-color:/g, "")) && r.sel.split(",").some((x) => /(^|\s)(h2|h3|\.cardh) \.sub$/.test(x.trim()) || /^\.pend \.cd$/.test(x.trim()))).map((r) => r.sel);
    ok(toned.length === 0 && /color:var\(--amb-ink-2\)/.test(of(":where(h2,h3,.cardh) .sub")) && /color:var\(--amb-ink\)/.test(of(":where(.pend) .cd")),
      "R12.2 a qualifier's own colour weighs nothing, so a tone on it (a warning beside a heading, a default's day) is drawn: " + J([toned, of(":where(h2,h3,.cardh) .sub"), of(":where(.pend) .cd")]));
    const small = of(".cardh .sub,h3 .sub");
    ok(/display:block/.test(small) && /font-size:var\(--amb-text-footnote\)/.test(small) && /font-weight:400/.test(small), "R12.3 an h3's qualifier is a small line under it, as a card head's: " + small);

    /* R13: Financials' statement. The hide rules are read where the layer keeps them and then asked of the cells the Desk draws, under each
       choice the switch makes (jsdom matches a selector, it lays nothing out; the measured widths are the handover's matrix) */
    const card = drawn.financials.querySelector(".finstmt"), tab = card && card.querySelector("table.pgrid");
    const heads = tab ? [...tab.tHead.rows[0].cells] : [], cells = tab ? [...tab.tBodies[0].rows].flatMap((r) => [...r.cells]).filter((c) => !c.classList.contains("l") && !c.hasAttribute("colspan")) : [];
    const results = tab ? [...tab.querySelectorAll("tr.tot")].map((r) => [r.cells[0].firstChild.textContent.trim(), r.classList.contains("amb-table__subtotal")]) : [];
    ok(!!tab && card.matches(".card.amb-pane") && tab.matches(".amb-table.amb-table--figures") && heads.length >= 4 && heads.slice(1).every((c) => c.classList.contains("is-num"))
      && cells.length >= 30 && cells.filter((c) => c.textContent.trim()).every((c) => c.classList.contains("is-num")) && results.length === 4 && results.every((x) => x[1]),
      "R13.1 the statement is Ambient's figures table in a pane: each figure and its head set at the column's end, each of its four results a subtotal: " + J([tab && tab.className, heads.length, cells.length, results]));
    const QUERY = "@containerfinstmt(max-width:1159px)", box = of(".finstmt"), hide = rules.filter((r) => r.at === QUERY && /display:none/.test(r.body)).map((r) => r.sel).join(",");
    const kinds = ["pm", "pq", "ph"].filter((g) => heads.some((c) => c.classList.contains(g)));
    const left = {};
    if (tab && hide) for (const b of card.querySelectorAll(".fgsw button")) {
      w.finGroup(b);
      const g = b.getAttribute("data-g");
      left[g] = [kinds.filter((k) => heads.some((c) => c.classList.contains(k) && !c.matches(hide))).join(","), heads.filter((c) => c.classList.contains("fy") && !c.matches(hide)).length,
        cells.filter((c) => !c.classList.contains(g) && !c.classList.contains("fy") && !c.matches(hide)).length, card.querySelector(".fgsw .on") === b];
    }
    ok(/container-type:inline-size/.test(box) && /container-name:finstmt/.test(box) && /display:none/.test(of(".fgsw")) && /display:inline-flex/.test(of(".fgsw", QUERY))
      && kinds.length >= 2 && Object.keys(left).length === kinds.length && kinds.every((k) => J(left[k]) === J([k, 1, 0, true])),
      "R13.2 the statement's card measures itself, and wherever it is narrower than all thirteen columns each choice leaves its own group and the year, nothing else: " + J([box, hide, left]));
    const STACK = "@containeramb(max-width:719px)", bar = of(".desk .amb-table--stack.pgrid :is(.g0,.fy)", STACK), under = of(".desk .amb-table--stack td>.finpct", STACK);
    const own = rules.filter((r) => /\.fintab tr\.tot/.test(r.sel) && /border-top:/.test(r.body)).map((r) => r.sel);
    ok(/border-left:0/.test(bar) && /grid-column:2/.test(under) && J(own) === J([".fintab tr.tot:not(.amb-table__subtotal) td"]) && /white-space:normal/.test(of(".fintab.pgrid th.l,.fintab.pgrid td.l,.fintab.pgrid .finpct")),
      "R13.3 stacked on a phone the statement draws no rule of the Desk's over a result's lines, no bar before the year, and a figure's second line under its figure: " + J([bar, under, own]));
  } finally { w.close(); }
}
