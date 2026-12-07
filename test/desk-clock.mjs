import { openMaster } from "../tools/payload.mjs";

/* 14 Oct 2026 (his review of Salt Admin and the Desk): the Desk's header carries a live clock in Kuala Lumpur time, and a
   refusal from the Worker on the queue reads as the Worker's own words with the entry held, never as a server gone. The 409
   that refused every loan repayment (readBook never lifted loans) read "stopped answering" and switched to downloads. */
export async function run({ ok }) {
  /* 7 Dec 2026: the window's Date is frozen before the page's scripts run (as test/counter-clock.mjs does), so a minute boundary cannot fall between the page's paint and the test's read. 15:59:30 UTC is 23:59 in Kuala Lumpur. */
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

    const box = w.document.createElement("div"); box.id = "wbSync"; w.document.body.appendChild(box);
    w.eval("qSyncState='server'");
    w.fetch = async () => ({ ok: false, status: 409, json: async () => ({ ok: false, error: "The loan no longer exists" }), text: async () => "" });
    const sent = await w.eval("qPost()");
    const state = w.eval("qSyncState");
    ok(sent === false && /The desk refused this: The loan no longer exists\. The entry is held on this device\./.test(box.textContent) && state === "server",
      "a 409 from the queue reads as the Worker's own words, the entry held, the desk still on the server: " + JSON.stringify({ sent, text: box.textContent, state }));
    /* 08 Dec 2026: the download road went with the laptop's desk server; a server error holds the entry and marks nothing sent */
    w.fetch = async () => ({ ok: false, status: 502, json: async () => ({}), text: async () => "" });
    w.eval("queue=[{at:'2099-01-01T00:00:05.000Z'}];qSentMark('2000-01-01T00:00:00.000Z');");
    const sent502 = await w.eval("qPost()");
    ok(sent502 === false && w.eval("qSyncState") === "server" && w.eval("qSentThrough") === "2000-01-01T00:00:00.000Z" && /No signal: held on this device/.test(box.textContent),
      "and a server error holds the entry on this device, marked sent nowhere, the desk still on the Worker's road: " + JSON.stringify({ sent502, state: w.eval("qSyncState"), text: box.textContent }));
  } finally { try { w.close(); } catch (e) { } }
}
