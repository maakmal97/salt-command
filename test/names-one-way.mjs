/* test/names-one-way.mjs (15 Dec 2026): THE NAMES PANEL DRAWS THE VAULT'S ONE WAY, WHEREVER IT OPENS.
 * The laptop's branch of the Desk's Names & IDs panel (the "Not encrypted" note, a Show and Hide toggle over the plaintext BIO map,
 * an editable row with a photo, chips and a first-seen hint) and namesShown()'s laptop half (`revealed` alone wherever SALT_CLOUD
 * was unset) left with the plaintext directory: nothing had filled BIO since bioLoad went in v1591. Two windows on the master, one
 * as the phone before its ping answers (no SALT_CLOUD), one after (SALT_CLOUD true):
 *   N1  with `revealed` at its default and no name decrypted, namesShown() is false in both, and the key is not lit
 *   N2  the open panel is the vault's in both: the passphrase box and Show names, the Encrypted note, every row masked; no Not
 *       encrypted note, no laptop Show or Hide, no row read from a directory ("not on file")
 *   N3  the panel's markup is the same text in both windows, closed and open
 *   N4  with a name decrypted, both show it in its row and draw Hide names; Hide names locks: the names dropped, `revealed` false
 *   N5  the plaintext directory's helpers are gone from the page: BIO, bioRaw, bioName, bioPhoto, bioScan, BIO_FIELDS
 * Every assertion is red under its own mutation (test/names-one-way.mutations.json). Invented codes and words only. */
import { openMaster } from "../tools/payload.mjs";

const J = JSON.stringify;

export async function run({ ok }) {
  const lap = await openMaster(), cloud = await openMaster();
  try {
    cloud.w.SALT_CLOUD = true;
    const both = [["no ping yet", lap.w], ["cloud", cloud.w]];
    const read = (w) => {
      const D = w.document, panel = D.getElementById("idPanel"), text = panel ? panel.textContent.replace(/\s+/g, " ") : "";
      return {
        shown: w.eval("namesShown()"),
        lit: !!(D.getElementById("idBtn") && D.getElementById("idBtn").classList.contains("on")),
        pass: !!D.getElementById("vrpass"), go: (D.getElementById("vrgo") || {}).textContent || "",
        hide: (D.getElementById("vreveal") || {}).textContent || "",
        encrypted: /Encrypted\./.test(text), plain: /Not encrypted/.test(text), onFile: /not on file/.test(text),
        masked: [...D.querySelectorAll("#idPanel tbody tr")].filter((r) => /••••••/.test(r.textContent)).length,
        people: Number(w.eval("roster.filter(function(id){return !isResellAcct(id)&&!/-Gen$/.test(id);}).length")),
        named: /An Invented Name/.test(text),
        html: (D.getElementById("revealCtrl") || {}).innerHTML || "",
      };
    };
    for (const [, w] of both) w.eval("vaultNames={};revealed=true;idOpen=false;renderReveal();");
    const closed = both.map(([k, w]) => [k, read(w)]);
    /* N1 */
    ok(closed.every(([, r]) => r.shown === false && !r.lit),
      "N1: with names not decrypted, namesShown() is false and the key is not lit, before the ping answers and after: " + J(closed.map(([k, r]) => [k, r.shown, r.lit])));
    for (const [, w] of both) w.eval("idOpen=true;renderReveal();");
    const open = both.map(([k, w]) => [k, read(w)]);
    /* 17 Dec 2026, his word: the vault's passphrase is digits, so the phone shows its number pad, and it stays masked */
    const vr = both.map(([, w]) => w.document.getElementById("vrpass")).filter(Boolean);
    ok(vr.length === 2 && vr.every((i) => i.type === "password" && i.inputMode === "numeric" && i.getAttribute("pattern") === "[0-9]*"),
      "the Desk's passphrase asks for the phone's number pad and stays masked: " + J(vr.map((i) => [i.type, i.inputMode, i.getAttribute("pattern")])));
    /* N2 */
    ok(open.every(([, r]) => r.pass && r.go === "Show names" && !r.hide && r.encrypted && !r.plain && !r.onFile && r.masked > 0 && r.masked === r.people),
      "N2: the open panel is the vault's, the passphrase box, Show names, the Encrypted note and every row masked, with no plaintext note, toggle or row: "
      + J(open.map(([k, r]) => [k, r.pass, r.go, r.hide, r.encrypted, r.plain, r.onFile, r.masked, r.people])));
    /* N3 */
    ok(closed[0][1].html === closed[1][1].html && open[0][1].html === open[1][1].html && open[0][1].html.length > 500,
      "N3: the panel is the same markup before the ping answers and after, closed and open (" + open[0][1].html.length + " characters open)");
    const code = String(lap.w.eval("roster.find(function(id){return !isResellAcct(id)&&!/-Gen$/.test(id);})||''"));
    for (const [, w] of both) w.eval("vaultNames={" + J(code) + ":'An Invented Name'};revealed=true;renderReveal();");
    const named = both.map(([k, w]) => [k, read(w)]);
    for (const [, w] of both) { const b = w.document.getElementById("vreveal"); if (b) b.click(); }
    const locked = both.map(([k, w]) => [k, J(w.eval("[Object.keys(vaultNames).length,revealed,namesShown()]"))]);
    /* N4 */
    ok(!!code && named.every(([, r]) => r.shown === true && r.lit && r.named && r.hide === "Hide names" && !r.pass)
        && locked.every(([, l]) => l === "[0,false,false]"),
      "N4: a decrypted name shows in its row under Hide names, and Hide names locks, before the ping answers and after: "
      + J(named.map(([k, r]) => [k, r.shown, r.named, r.hide])) + " then " + J(locked));
    /* N5 */
    const left = String(lap.w.eval("['BIO','bioRaw','bioName','bioPhoto','bioScan','BIO_FIELDS'].filter(function(n){try{return typeof eval(n)!=='undefined';}catch(e){return false;}}).join(', ')"));
    ok(left === "", "N5: the plaintext directory's helpers are gone from the page: " + (left || "none left"));
  } finally {
    try { lap.w.close(); } catch (e) { }
    try { cloud.w.close(); } catch (e) { }
  }
}
