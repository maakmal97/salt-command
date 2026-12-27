import { openMaster } from "../tools/payload.mjs";

/* the Desk's header carries a live clock in Kuala Lumpur time, and a
   refusal from the Worker on the queue read as the Worker's own words with the entry held, never as a server gone, until the
   Desk stopped posting. */
export async function run({ ok }) {
  /* the window's Date is frozen before the page's scripts run (as test/counter-clock.mjs does), so a minute boundary cannot fall between the page's paint and the test's read. 15:59:30 UTC is 23:59 in Kuala Lumpur. */
  const NOW = Date.UTC(2026, 11, 1, 15, 59, 30);
  const { w } = await openMaster(undefined, { before(win) { win.eval("(function(R,n){function D(a,b,c,d,e,f,g){return arguments.length?new R(...arguments):new R(n)}D.prototype=R.prototype;D.now=function(){return n};D.UTC=R.UTC;D.parse=R.parse;window.Date=D})(Date," + NOW + ")"); } });
  try {
    const kl = () => { const p = {}; new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuala_Lumpur", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(NOW)).forEach((x) => { p[x.type] = x.value; }); return p.hour + ":" + p.minute; };
    const clock = w.document.getElementById("deskClock");
    const want = kl(), shown = clock ? clock.textContent : null;
    ok(!!clock && shown === want, "the Desk's header shows the time in Kuala Lumpur: " + JSON.stringify({ shown, want }));
    clock.textContent = "";
    w.document.dispatchEvent(new w.Event("visibilitychange"));
    ok(clock.textContent === want, "and paints it again when the page comes back into view: " + JSON.stringify(clock.textContent));

    /* The queue refusal and server error checks went with item 4 step E1: the Desk posts nothing, so no answer of
       the Worker's is read here. Salt Admin shows its own refusals in the Worker's words. */
  } finally { try { w.close(); } catch (e) { } }
}
