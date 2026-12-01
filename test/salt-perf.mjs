import { openMaster } from "../tools/payload.mjs";

/* 01 Dec 2026, S0 of the speed plan (Wave 0): SALT_PERF, THE DESK'S OWN TIMER. render() and recompute() are wrapped (never renderNow),
 * each timed into a ring of the last 50 entries with a render's caller as its reason; saltPerf() returns the ring as text.
 *   P1  saltPerf() returns text naming the timer, and the open's own recompute and render were timed
 *   P2  one render adds one timed render entry, its reason the function that called it; one bare recompute adds one recompute entry
 *   P3  the ring never holds more than 50, while the counts go on
 *   P4  the timer draws nothing: a render draws what it drew before, and saltPerf() leaves the page and its storage as they were
 *   P5  (his answer to Ask 1) /desk#perf opens the system's sheet holding saltPerf()'s text, with Close and Copy as the system's
 *       44px ghosts; Copy reads the ring again and copies it; Close takes the sheet away and clears the address
 * Every assertion is red under its own mutation (test/salt-perf.mutations.json). */
export async function run({ ok }) {
  const { w } = await openMaster();
  try {
    const P = () => w.SALT_PERF, J = JSON.stringify;
    const text = typeof w.saltPerf === "function" ? w.saltPerf() : null;
    ok(typeof text === "string" && /^SALT_PERF, build /.test(text) && /renders by reason: /.test(text) && P().n.recompute >= 1 && P().n.render >= 1,
      "P1: saltPerf() returns the timer as text, and the open's recompute and render were timed: " + J([text && text.split("\n")[0], P() && P().n]));
    /* P2: a render from a named caller, then a bare recompute */
    const r0 = P().n.render, t0 = w.performance.now();
    w.eval("function wave0Caller(){render();} wave0Caller();");
    const lastOf = (k) => P().ring.filter((e) => e.k === k).pop();
    const lr = lastOf("render");
    ok(P().n.render === r0 + 1 && lr && lr.t >= Math.floor(t0) && typeof lr.ms === "number" && lr.ms >= 0 && /^wave0Caller /.test(lr.why) && P().why[lr.why] === 1,
      "P2: one render adds one timed render entry whose reason is its caller: " + J([P().n.render - r0, lr]));
    const c0 = P().n.recompute, t1 = w.performance.now();
    w.eval("recompute()");
    const lc = P().ring[P().ring.length - 1];
    ok(P().n.recompute === c0 + 1 && lc.k === "recompute" && lc.t >= Math.floor(t1) && typeof lc.ms === "number",
      "P2: one bare recompute adds one timed recompute entry: " + J([P().n.recompute - c0, lc]));
    /* P3 */
    const r1 = P().n.render;
    w.eval("for(let i=0;i<60;i++)render();");
    ok(P().ring.length === 50 && P().n.render === r1 + 60, "P3: after 60 more renders the ring holds 50 and the count holds all: " + J([P().ring.length, P().n.render - r1]));
    /* P4: a render twice over draws the same page, and the text read changes nothing */
    const main = () => w.document.querySelector("main.main").innerHTML, page = () => w.document.documentElement.outerHTML;
    w.eval("render()"); const once = main(); w.eval("render()"); const twice = main();
    ok(once.length > 1000 && once === twice, "P4: a render under the timer draws what the render before it drew: " + J([once.length, twice.length]));
    const before = page(), kept = w.localStorage.length;
    w.saltPerf();
    ok(page() === before && w.localStorage.length === kept, "P4: reading saltPerf() leaves the page and its storage as they were");
    /* P5: the address opens the sheet; a bounded poll on its state, capped in wall time */
    ok(!w.document.getElementById("perfSheet"), "P5: no sheet before the address names it");
    w.location.hash = "#perf";
    const D = w.document, until = async (f) => { for (const t = Date.now(); !f() && Date.now() - t < 5000;) await new Promise((r) => setTimeout(r, 5)); return f(); };
    await until(() => D.getElementById("perfSheet"));
    const sh = D.getElementById("perfSheet"), ta = sh && sh.querySelector("textarea"), btn = (k) => sh && sh.querySelector('[data-perf="' + k + '"]');
    ok(!!sh && sh.classList.contains("salt-sheet") && sh.getAttribute("role") === "dialog" && !!D.querySelector(".salt-sheet-scrim") && ta && ta.readOnly && /^SALT_PERF, build /.test(ta.value)
      && btn("close").classList.contains("salt-ghost") && btn("copy").classList.contains("salt-ghost") && !sh.querySelector("[style]"),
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
    btn("close").click();
    ok(!D.getElementById("perfSheet") && !D.querySelector(".salt-sheet-scrim") && w.location.hash === "", "P5: Close takes the sheet and its scrim away and clears the address: " + J(w.location.hash));
  } finally { try { w.close(); } catch (e) { } }
}
