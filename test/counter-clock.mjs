import { JSDOM } from "jsdom";
import { landingPage } from "../stmt/page.js";

/* a live clock on the Counter's header and beside Salt Admin's name, Kuala Lumpur time, painted
   on load and again when the page comes back into view. The clock is the time line of each place's hero, the Counter's one hero.
   Salt Admin's clock is the time of every place's status row, after its live line; no hero of his holds a time line. */
export async function run({ ok }) {
  /* the window's Date is frozen before the page's script runs, and the page's time is compared with that one instant's
     Kuala Lumpur time, so a minute boundary cannot fall between the page's read and the test's. 15:59:30 UTC is 23:59 in Kuala Lumpur
     (UTC is 15:59, the same date, so only the hour tells the zones apart), so a clock painted in the wrong zone reads differently. */
  const NOW = Date.UTC(2026, 11, 1, 15, 59, 30);
  const kl = () => { const p = {}; new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuala_Lumpur", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(NOW)).forEach((x) => { p[x.type] = x.value; }); return p.hour + ":" + p.minute; };
  const swallow = () => { };
  process.on("unhandledRejection", swallow);
  /* the Counter's hero carries no bare clock any more; Salt Admin's places keep theirs (in their status row), so the script is read there */
  const dom = new JSDOM(landingPage("", "nclk", { master: "", accounts: [] }), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(w) {
      w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}), text: async () => "" });
      w.eval("(function(R,n){function D(a,b,c,d,e,f,g){return arguments.length?new R(...arguments):new R(n)}D.prototype=R.prototype;D.now=function(){return n};D.UTC=R.UTC;D.parse=R.parse;window.Date=D})(Date," + NOW + ")");
    } });
  try {
    await new Promise((r) => setTimeout(r, 300));
    const D = dom.window.document, c = D.querySelector("#mHome > .amb-head > .amb-status > span.amb-status__time.clk[data-clock]");
    const want = kl(), got = c ? c.textContent : null;
    ok(!!c && got === want, "a place of Salt Admin shows the time in Kuala Lumpur in its status row, digits only: " + JSON.stringify({ got, want }));
    /* a hero with no clock fails the check above cleanly, it does not throw here */
    if (c) c.textContent = "";
    D.dispatchEvent(new dom.window.Event("visibilitychange"));
    ok(!!c && c.textContent === want, "and paints it again when the page comes back into view: " + JSON.stringify(c && c.textContent));
  } finally { dom.window.close(); process.off("unhandledRejection", swallow); }
  const counter = new JSDOM(landingPage("abcd-efgh", "nclk3", null)).window.document;
  ok(counter.querySelectorAll("#tabs header.amb-hero").length === 1 && counter.querySelectorAll("#tabs .amb-hero__time, #tabs [data-clock]").length === 0, "the Counter's hero carries no bare clock");
  const owner = landingPage("", "nclk2", { master: "", accounts: [] });
  /* the heroes hold a title alone; the clock is each place's status row's, after its live line, and the first live line holds the id */
  const od = new JSDOM(owner).window.document, rows = [...od.querySelectorAll("#roster .amb-place > .amb-head > .amb-status")];
  const timed = rows.filter((r) => r.children[0].matches("span.amb-status__live.abarlive[data-barlive]") && r.children[1].matches("span.amb-status__time.clk[data-clock]"));
  ok(rows.length >= 5 && timed.length === rows.length && (owner.match(/id="aBarLive"/g) || []).length === 1 && od.querySelectorAll("header.amb-hero .amb-hero__time").length === 0
    /* each hero's kicker, the line a phone reads over the title, carries the clock too, after its live word; still no time line in a hero */
    && od.querySelectorAll("#roster .amb-place > header.amb-hero > p.amb-hero__kicker > span[data-kicklive] + span[data-clock]").length === rows.length && od.querySelectorAll("header.amb-hero [data-clock]").length === rows.length,
    "every place of Salt Admin carries the clock in its status row, after the live line, the first holding its id, and in its hero's kicker, and no hero holds a time line: " + [rows.length, timed.length].join(" of "));
}
