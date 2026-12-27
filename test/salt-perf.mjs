import { openMaster } from "../tools/payload.mjs";

/* SALT_PERF, THE DESK'S OWN TIMER. render() and recompute() are wrapped (never renderNow),
 * each timed into a ring of the last 50 entries with a render's caller as its reason; saltPerf() returns the ring as text.
 *   P1  saltPerf() returns text naming the timer, the open's own recompute and render were timed, and the first read stores nothing
 *   P2  one render adds one timed entry, its reason the function that called it, its recomputes counted inside it and not ringed;
 *       one bare recompute adds one recompute entry
 *   P3  the ring never holds more than 50, while the counts go on, sixty renders from one place counted under that one reason
 *   P4  the timer draws nothing: a render draws what it drew before, and saltPerf() leaves the page as it was
 *   P5 /desk#perf opens the system's sheet holding saltPerf()'s text, with Close and Copy as the system's
 *       44px ghosts; Copy reads the ring again and copies it; Tab stays inside, Escape stops there and shuts it; Close takes the
 *       sheet away and puts back the address of the place showing
 *   P6 the master opened with #perf already in the address shows the sheet, as the phone opens it
 *   P7 saltPerf() carries one network line: the first byte and each same-origin read's start and length, paths
 *       only, no query, nothing from another origin or of another kind; empty or failing timing entries leave it saying so
 *   P8 Timings' Turn blur off sets data-noblur on <html> for the visit, says which way it stands, and stores nothing; the styles take every blur off under it
 * Every assertion is red under its own mutation (test/salt-perf.mutations.json). */
export async function run({ ok }) {
  /* an empty timing API, as a browser with none reports: every saltPerf() read then runs the line over nothing */
  const { w } = await openMaster(undefined, { before(w) { w.performance.getEntriesByType = () => []; } });
  try {
    const P = () => w.SALT_PERF, J = JSON.stringify;
    /* storage as a whole, both stores, read before the first saltPerf() (Fable's review: a key it stores once is there by any later read) */
    const stores = () => J([w.localStorage, w.sessionStorage].map((s) => { const o = {}; for (let i = 0; i < s.length; i++) { const k = s.key(i); o[k] = s.getItem(k); } return o; }));
    const kept = stores();
    const text = typeof w.saltPerf === "function" ? w.saltPerf() : null;
    ok(typeof text === "string" && /^SALT_PERF, build /.test(text) && /renders by reason: /.test(text) && P().n.recompute >= 1 && P().n.render >= 1,
      "P1: saltPerf() returns the timer as text, and the open's recompute and render were timed: " + J([text && text.split("\n")[0], P() && P().n]));
    ok(stores() === kept, "P1: reading saltPerf() stores nothing in either store");
    /* P2: a render from a named caller, then a bare recompute */
    const r0 = P().n.render, c00 = P().n.recompute, t0 = w.performance.now();
    w.eval("function wave0Caller(){render();} wave0Caller();");
    const lastOf = (k) => P().ring.filter((e) => e.k === k).pop();
    const lr = lastOf("render");
    ok(P().n.render === r0 + 1 && lr && lr.t >= Math.floor(t0) && typeof lr.ms === "number" && lr.ms >= 0 && /^wave0Caller /.test(lr.why) && P().why[lr.why] === 1,
      "P2: one render adds one timed render entry whose reason is its caller: " + J([P().n.render - r0, lr]));
    const since = P().ring.filter((e) => e.t >= Math.floor(t0));
    ok(lr.rc >= 1 && P().n.recompute - c00 === lr.rc && typeof lr.rcMs === "number" && since.length === 1 && since[0] === lr
      && new RegExp("\\(" + lr.rc + " recomputes, ").test(w.saltPerf()),
      "P2: the render's own recomputes are counted in its entry and shown there, and take no place in the ring: " + J([lr.rc, P().n.recompute - c00, since.length]));
    const c0 = P().n.recompute, t1 = w.performance.now();
    w.eval("recompute()");
    const lc = P().ring[P().ring.length - 1];
    ok(P().n.recompute === c0 + 1 && lc.k === "recompute" && lc.t >= Math.floor(t1) && typeof lc.ms === "number",
      "P2: one bare recompute adds one timed recompute entry: " + J([P().n.recompute - c0, lc]));
    /* P3 */
    const r1 = P().n.render;
    w.eval("for(let i=0;i<60;i++)render();");
    const site = lastOf("render").why;
    ok(P().ring.length === 50 && P().n.render === r1 + 60 && P().ring.every((e) => e.k === "render"), "P3: after 60 more renders the ring holds 50 renders and the count holds all: " + J([P().ring.length, P().n.render - r1]));
    ok(P().why[site] === 60, "P3: sixty renders from one place are counted under that one reason: " + J([site, P().why[site]]));
    /* P4: a render twice over draws the same page, and the text read changes nothing */
    const main = () => w.document.querySelector("main#deskcol").innerHTML, page = () => w.document.documentElement.outerHTML;
    w.eval("render()"); const once = main(); w.eval("render()"); const twice = main();
    ok(once.length > 1000 && once === twice, "P4: a render under the timer draws what the render before it drew: " + J([once.length, twice.length]));
    const before = page();
    w.saltPerf();
    ok(page() === before && stores() === kept, "P4: reading saltPerf() leaves the page and both stores as they were");
    /* P5: the address opens the sheet; a bounded poll on its state, capped in wall time */
    ok(!w.document.getElementById("perfSheet"), "P5: no sheet before the address names it");
    const D = w.document, until = async (f) => { for (const t = Date.now(); !f() && Date.now() - t < 5000;) await new Promise((r) => setTimeout(r, 5)); return f(); };
    const openSheet = async () => { w.location.hash = "#perf"; await until(() => D.getElementById("perfSheet")); return D.getElementById("perfSheet"); };
    const sh = await openSheet(), ta = sh && sh.querySelector("textarea"), btn = (k) => sh && sh.querySelector('[data-perf="' + k + '"]');
    /* salt-ds's sheet and ghost left the Desk; the sheet is Ambient's (amb-sheet, standing
       open), its scrim the Desk's own (perf-scrim, design/desk/kit.css) and Close and Copy Ambient's quiet pills */
    const quiet = (b) => !!b && b.classList.contains("amb-pill") && b.classList.contains("amb-pill--quiet");
    ok(!!sh && sh.classList.contains("amb-sheet") && sh.getAttribute("role") === "dialog" && !!D.querySelector(".perf-scrim") && ta && ta.readOnly && /^SALT_PERF, build /.test(ta.value)
      && quiet(btn("close")) && quiet(btn("copy")) && !sh.querySelector("[style]"),
      "P5: #perf opens the system's sheet with the timer's text, read only, and Close and Copy as the system's ghosts: " + J([!!sh, ta && ta.value.split("\n")[0]]));
    let copied = null;
    Object.defineProperty(w.navigator, "clipboard", { value: { writeText: async (s) => { copied = s; } }, configurable: true });
    const shown = ta.value;
    w.eval("render()");
    const n = P().n.render;
    btn("copy").click();
    await until(() => copied !== null && btn("copy").textContent === "Copied");
    ok(copied && copied !== shown && copied === ta.value && copied.split("\n")[0].includes(": " + n + " renders,") && btn("copy").textContent === "Copied",
      "P5: Copy reads the ring again and copies it: " + J([copied && copied.split("\n")[0], n, btn("copy").textContent]));
    /* Tab from the last control goes to the first, and Shift-Tab from the first to the last */
    const tab = (shift) => { const e = new w.KeyboardEvent("keydown", { key: "Tab", shiftKey: !!shift, bubbles: true, cancelable: true }); D.activeElement.dispatchEvent(e); return e.defaultPrevented; };
    const ctl = [...sh.querySelectorAll("button,textarea")];
    ctl[ctl.length - 1].focus(); const held1 = tab(false), at1 = D.activeElement;
    ctl[0].focus(); const held2 = tab(true), at2 = D.activeElement;
    ok(held1 && at1 === ctl[0] && held2 && at2 === ctl[ctl.length - 1], "P5: Tab stays inside the sheet: " + J([held1, ctl.indexOf(at1), held2, ctl.indexOf(at2)]));
    btn("close").click();
    const addr = w.eval("curAddr");
    ok(!D.getElementById("perfSheet") && !D.querySelector(".perf-scrim") && typeof addr === "string" && addr && w.location.hash === "#" + addr,
      "P5: Close takes the sheet and its scrim away and puts back the address of the place showing: " + J([w.location.hash, addr]));
    const sh2 = await openSheet();
    let leaked = 0; const spy = () => { leaked++; }; D.body.addEventListener("keydown", spy);
    sh2.querySelector("textarea").dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    D.body.removeEventListener("keydown", spy);
    ok(!!sh2 && !D.getElementById("perfSheet") && leaked === 0 && w.location.hash === "#" + addr, "P5: Escape shuts the sheet and goes no further: " + J([leaked, w.location.hash]));
    /* P7: the network line, under stubbed timing entries (jsdom has none) */
    const entries = { navigation: [{ responseStart: 412.4 }], resource: [
      { name: "http://localhost/queue/ping?k=SECRETKEY&x=1", initiatorType: "fetch", startTime: 1200.4, duration: 55.6 },
      { name: "http://localhost/vault", initiatorType: "fetch", startTime: 30.2, duration: 9.4 },
      { name: "http://localhost/pins/pin-user-x/pin-id-9", initiatorType: "fetch", startTime: 40.1, duration: 3.2 },
      { name: "https://elsewhere.example/hush", initiatorType: "fetch", startTime: 5, duration: 5 },
      { name: "http://localhost/pic.png", initiatorType: "img", startTime: 6, duration: 6 }] };
    w.performance.getEntriesByType = (k) => entries[k] || [];
    const line = (t) => t.split("\n").find((l) => /^the network/.test(l)) || "";
    const net = line(w.saltPerf()), lines = w.saltPerf().split("\n");
    ok(net.includes("first byte 412;") && net.includes("queue/ping 1200+56") && net.includes("vault 30+9") && !/SECRETKEY|[?=]|elsewhere|hush|pic/.test(net)
      && /^renders by reason: /.test(lines[1]) && lines[2] === net && /^the last /.test(lines[3]),
      "P7: the network line follows the renders by reason, with the first byte and each same-origin read, paths only: " + J(net));
    ok(net.includes("pins 40+3") && !/pin-user-x|pin-id-9/.test(net), "P7: a read of a pin is named pins alone, with no username or id: " + J(net));
    const many = Array.from({ length: 31 }, (_, i) => ({ name: "http://localhost/read" + i, initiatorType: "fetch", startTime: i, duration: 1 }));
    w.performance.getEntriesByType = (k) => (k === "resource" ? many : []);
    const capped = line(w.saltPerf());
    ok(!capped.includes("read0 ") && capped.includes("read1 ") && capped.includes("read30 "), "P7: the line keeps the last thirty reads and drops the oldest: " + J(capped.length));
    w.performance.getEntriesByType = () => [];
    ok(/first byte not reported; no reads$/.test(line(w.saltPerf())), "P7: a browser with no timing entries gets a line that says so: " + J(line(w.saltPerf())));
    w.performance.getEntriesByType = () => { throw new Error("no timing here"); };
    let t7 = null; try { t7 = w.saltPerf(); } catch (e) { }
    ok(typeof t7 === "string" && /^SALT_PERF, build /.test(t7) && /^the network: not reported$/m.test(t7), "P7: timing entries that throw never stop saltPerf()");
    /* P8: the blur off, for the visit alone */
    w.performance.getEntriesByType = () => [];
    const btnIn = (k) => D.querySelector('[data-perf="' + k + '"]'), blur = () => btnIn("blur"), root = D.documentElement;
    await openSheet();
    const was8 = stores(), says = () => [blur().textContent, root.hasAttribute("data-noblur")], b0 = says();
    blur().click(); const b1 = says();
    ok(quiet(blur()) && J(b0) === J(["Turn blur off", false]) && J(b1) === J(["Turn blur on", true]) && !!D.getElementById("perfSheet") && stores() === was8,
      "P8: Turn blur off, pressed in the sheet, which stays, turns the blur off on <html>, then offers it back, and stores nothing: " + J([b0, b1]));
    btnIn("close").click();
    const kept8 = root.hasAttribute("data-noblur");
    await openSheet();
    const b2 = says(); blur().click(); const b3 = says();
    ok(kept8 && J(b2) === J(["Turn blur on", true]) && J(b3) === J(["Turn blur off", false]), "P8: it lasts once the sheet is shut, the sheet opened again says which way it stands, and a second press puts the blur back: " + J([kept8, b2, b3]));
    btnIn("close").click();
    const css = [...D.querySelectorAll("style")].map((x) => x.textContent).join("");
    ok(/\[data-noblur\] \*,\[data-noblur\] \*::before,\[data-noblur\] \*::after\{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;\}/.test(css), "P8: the styles take every blur off under it");
  } finally { try { w.close(); } catch (e) { } }
  /* P6: the phone's road, a desk opened with #perf already in the address (P5 sets it on a desk already open) */
  const phone = (await openMaster(undefined, { before(w) { w.history.replaceState(null, "", "/#perf"); } })).w;
  try {
    const D = phone.document;
    for (const t = Date.now(); !D.getElementById("perfSheet") && Date.now() - t < 5000;) await new Promise((r) => setTimeout(r, 5));
    const ta = D.querySelector("#perfSheet textarea");
    ok(!!D.getElementById("perfSheet") && !!D.querySelector(".perf-scrim") && ta && /^SALT_PERF, build /.test(ta.value),
      "P6: a desk opened with #perf in the address shows the sheet with the timer's text: " + JSON.stringify([!!ta, ta && ta.value.split("\n")[0]]));
  } finally { try { phone.close(); } catch (e) { } }
}
