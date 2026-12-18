/* test/desk-redesign.mjs: THE DESK'S REDESIGN ON AMBIENT (19 Dec 2026, his word: "look at how ugly the Desk is on Ambient", "Fable to
 * work hard on this one"). The Desk moved to Ambient in K1 to K13 with its older CSS carried onto Ambient's tokens, and drawn in Chromium at
 * 390 (touch), 1180, 1440 and 1920, light and dark, it read as two systems: spaced capital labels and mono figures beside Ambient's own
 * voice, flat cards beside Ambient's panes, folds with a triangle of the browser's, a phone ledger that cut a day to "18 Dec 202", charts in
 * 9px mono with a log axis whose names stood on each other, and a status row whose counts could not be told apart. The redesign keeps every
 * figure and every road and changes how they are drawn. jsdom lays nothing out, so each rule is read as the master carries it (the Desk's
 * layer blocks) and each piece of markup as the Desk draws it on the frozen book; the measured pages are the Chromium probe's, in the
 * version's notes and the before and after sheets beside the handover.
 *   R1  every fold is Ambient's fold: its head, its title a heading, its chevron last (no triangle of the browser's)
 *   R2  a chart's words are the page's own face at 12px, never mono, and no chart states a size under 12px
 *   R3  a log axis names its 1, 2 and 5 only, on both charts that draw one
 *   R4  the ledger's filters are Ambient's fields, each named for a reader
 *   R5  the cash table's figures are marked as figures, so none wraps inside its sum
 *   R6  a second line under a table's figure is Ambient's (amb-table__sub)
 *   R7  Coverage: a place in a table is Ambient's reference link, and Play is a quiet pill
 *   R8  the voice: mono for codes alone (and the speed readout he copies); a figure in a table is the page's face with tabular numbers
 *   R9  the ledger: the party's track gives way so the State stays on the page, and a phone's line is stacked whole
 *   R10 the panes: an associate's card is padded at its sides when shut, a tile inside a card is a well, findings stand at the card's edge
 *   R11 the rows: to-dos fill the width in columns, the book switch is as wide as its books, Coverage's From and To stand as a pair,
 *       and a heading draws no rule beside it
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
  const { w } = await openMaster();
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
    const ticks = [0.1, 0.2, 0.3, 0.5, 0.6, 0.9, 1, 2, 3, 5, 7, 10, 20, 50, 90, 100].map((v) => String(w.logUnit(v)));
    ok(J(ticks) === J(["0.1 unit", "0.2 unit", "", "0.5 unit", "", "", "1 unit", "2 unit", "", "5 unit", "", "10 unit", "20 unit", "50 unit", "", "100 unit"]),
      "R3.1 a log axis names the 1, the 2 and the 5 of each decade and no other tick: " + J(ticks));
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
    const fig = of("td.mono:not(.l)");
    ok(/font-family:inherit/.test(fig) && /font-variant-numeric:tabular-nums/.test(fig) && !/--amb-font-mono/.test(fig),
      "R8.2 a figure in a table is the page's own face with tabular numbers: " + fig);

    /* R9 */
    const wide = rules.filter((r) => r.at === "" && /^\.lrow,\.lmove,\.lhead$|^\.lrow,\.lhead,\.lmove$|\.lrow/.test(r.sel) && /grid-template-columns:var\(--lc-e\)/.test(r.body)).map((r) => r.body);
    ok(wide.length >= 1 && wide.every((b) => /minmax\(min\(var\(--lc-party\),5\.5rem\),1fr\)/.test(b)) && /white-space:normal/.test(of(".lrow .lc-party")),
      "R9.1 the party's track gives way and its name wraps, so the State stays on the page beside the rail: " + J([wide.map((b) => (b.match(/grid-template-columns:[^;]*/) || [""])[0]), of(".lrow .lc-party")]));
    const phone = of(".ledwrap .lrow", "@containerledger(max-width:479px)");
    ok(/grid-template-areas:"grpgrpstate""qtypricetot"/.test(phone) && /grid-template-columns:autominmax\(0,1fr\)auto/.test(phone),
      "R9.2 under 480px of its own width an order's line is stacked whole, who and when over the figures: " + phone.slice(0, 160));

    /* R10 */
    const shut = of("details.rcard"), opened = of("details.rcard[open]");
    ok(/padding:0var\(--amb-space-4\)/.test(shut) && /padding-bottom:var\(--amb-space-4\)/.test(opened), "R10.1 an associate's card is padded at its sides shut and at its foot open: " + J([shut, opened]));
    const well = of(".desk :is(.card,.pend,details.rcard) .amb-tile");
    ok(/background:var\(--amb-well\)/.test(well) && /box-shadow:none/.test(well) && /border-color:transparent/.test(well), "R10.2 a tile inside a card is a well, with no edge or shadow of its own: " + well);
    ok(/padding-inline:0/.test(of(".desk .insight.amb-prose")), "R10.3 a card's findings stand at the card's edge, not 16px inside it: " + of(".desk .insight.amb-prose"));

    /* R11 */
    ok(/grid-template-columns:repeat\(auto-fill,minmax\(min\(26rem,100%\),1fr\)\)/.test(of(".desk .acts.amb-stack")), "R11.1 to-dos fill the width in columns of 26rem: " + of(".desk .acts.amb-stack"));
    ok(/width:fit-content/.test(of(".desk .prodsw")) && /max-width:100%/.test(of(".desk .prodsw")), "R11.2 the book switch is as wide as its books and never wider than the page: " + of(".desk .prodsw"));
    const brk = of(".desk .mapperiod::after"), lab = of(".desk .mapperiod>label");
    ok(/flex:00100%/.test(brk) && /order:1/.test(brk) && /order:2/.test(lab), "R11.3 Coverage's From and To stand as a pair on a line of their own: " + J([brk, lab]));
    ok(/display:none/.test(of("h2 .rule")) && !!m.match(/<h2[^>]*>[^<]*<span class="rule">/), "R11.4 a heading draws no rule beside it: " + of("h2 .rule"));
  } finally { w.close(); }
}
