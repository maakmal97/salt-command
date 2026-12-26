/* test/desk-names.mjs: NAMES AND IDS, AND THE DESK'S QUESTIONS, ON AMBIENT.
 * The names drawer is Ambient's sheet; every confirm and prompt box the Desk opens is a sheet of its own (deskAsk)
 * asking the same question in the same words. jsdom lays nothing out, so this proves the markup, what the sheets answer and what they keep.
 *   N1  the drawer is a <dialog class="amb-sheet"> named by its title, opened by the key and shut by its Close, with no style written
 *   N2  locked, it holds the passphrase field and Show names, and no name: every person's row is masked
 *   N3  the Desk's script opens no browser box: no confirm( and no prompt( outside a comment
 *   N4  deskAsk asks in a sheet with the question's own words and answers Yes as true, Cancel as false, and closes the sheet
 *   N5  a secret question is a password field, answers the typed text, empties the field as it answers, and Cancel answers null
 * Every assertion is red under its own mutation (test/desk-names.mutations.json). */
import { openMaster } from "../tools/payload.mjs";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const J = JSON.stringify, REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
export async function run({ ok }) {
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  try {
    const d = w.document;
    w.eval("vaultNames={};idOpen=false;renderReveal();");
    d.getElementById("idBtn").click();
    const dlg = d.getElementById("idPanel");
    /* N1 */
    ok(!!dlg && dlg.tagName === "DIALOG" && dlg.classList.contains("amb-sheet") && dlg.hasAttribute("open") && dlg.getAttribute("aria-labelledby") === "idTitle"
      && (d.getElementById("idTitle") || {}).textContent === "Names & IDs", "N1.1 the key opens the drawer as Ambient's sheet, named by its title");
    const styled = [...d.getElementById("revealCtrl").querySelectorAll("[style]")].map((e) => e.id || e.className);
    ok(styled.length === 0, "N1.2 nothing in the drawer is styled inline: " + J(styled));
    d.getElementById("idClose").click();
    ok(w.eval("idOpen") === false && !(d.getElementById("idPanel") || { hasAttribute: () => false }).hasAttribute("open"), "N1.3 its Close shuts it and the key's state with it");
    /* N2 */
    w.eval("idOpen=true;renderReveal();");
    const rows = [...d.querySelectorAll("#idPanel tbody tr")], people = rows.filter((r) => /Party/.test(r.textContent));
    const pass = d.getElementById("vrpass");
    ok(!!pass && pass.type === "password" && pass.classList.contains("amb-input") && !!d.querySelector('#idPanel label[for="vrpass"]') && !!d.getElementById("vrgo"),
      "N2.1 locked, the drawer asks for the passphrase in Ambient's labelled field, with Show names");
    const eye = pass.nextElementSibling;
    pass.value = "0000"; eye.click(); const seen = [pass.type, eye.getAttribute("aria-pressed")]; eye.click();
    ok(eye.matches("button.amb-peek__eye[type=button]") && eye.getAttribute("aria-label") === "Show the passphrase" && J(seen) === J(["text", "true"]) && pass.type === "password" && eye.getAttribute("aria-pressed") === "false",
      "N2.3 an eye in the box shows the passphrase and hides it again: " + J(seen));
    pass.value = "";
    ok(people.length > 0 && people.every((r) => /••••••/.test(r.textContent)), "N2.2 and every person's row is masked: " + people.length);
    w.eval("idOpen=false;renderReveal();");
    /* N3 */
    const m = readFileSync(process.env.SALT_MASTER || join(REPO, "master", "salt_command.html"), "utf8");
    const script = m.slice(m.indexOf("</style>")).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/[^\n]*/g, "$1");
    const boxes = [...script.matchAll(/(^|[^.\w$])(confirm|prompt)\(/g)].map((x) => x[2]);
    ok(boxes.length === 0, "N3 the Desk's script opens no browser box: " + J(boxes));
    /* N4 */
    let asked = [];
    const said = () => { const e = d.querySelector("dialog.deskask .amb-sheet__body > p"); return e ? e.textContent : null; };
    w.confirm = (q) => { asked.push(q === said() ? q : "drawn: " + said()); return true; };
    const yes = await w.eval("deskAsk('Discard this unsent entry?\\n\\nSelf-use 2 units')");
    w.confirm = (q) => { asked.push(q === said() ? q : "drawn: " + said()); return false; };
    const no = await w.eval("deskAsk('Discard this unsent entry?')");
    ok(yes === true && no === false && J(asked) === J(["Discard this unsent entry?\n\nSelf-use 2 units", "Discard this unsent entry?"]) && !d.querySelector(".deskask"),
      "N4.1 a question is a sheet asking the same words; Yes answers true, Cancel false, and the sheet goes: " + J([yes, no, asked]));
    const p = w.eval("deskAsk('Delete this warning?')"), sheet = d.querySelector("dialog.deskask");
    ok(!!sheet && sheet.classList.contains("amb-sheet") && sheet.querySelector(".amb-sheet__body > p").textContent === "Delete this warning?"
      && !!sheet.querySelector('[data-ask="yes"].amb-pill') && !!sheet.querySelector('[data-ask="no"].amb-pill--quiet'), "N4.2 the sheet holds the question, a quiet Cancel and Yes");
    await p;
    /* N5 */
    const fields = [];
    w.prompt = (q) => { const f = d.getElementById("deskAskIn"), e = f && f.nextElementSibling; fields.push(f && f.type); if (e) { e.click(); fields.push(e.getAttribute("aria-label"), f.type); } return "k-123"; };
    let typed = null, kept = "?";
    const pp = w.eval("deskAsk('This desk needs its write key.',{field:'Write key',secret:true})");
    const f0 = d.getElementById("deskAskIn");
    typed = await pp; kept = f0 ? f0.value : "?";
    w.prompt = () => null;
    const none = await w.eval("deskAsk('This desk needs its write key.',{field:'Write key',secret:true})");
    ok(typed === "k-123" && J(fields) === J(["password", "Show the write key", "text"]) && kept === "" && none === null && !d.querySelector(".deskask"),
      "N5 a secret is a password field with an eye that shows it, answered with what was typed, emptied as it answers; Cancel answers null: " + J([typed, fields, kept, none]));
  } finally { w.close(); }
}
