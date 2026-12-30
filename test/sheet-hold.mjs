/* test/sheet-hold.mjs: A REFUSAL KEEPS THE CHANGE SHEET OPEN WITH WHAT HE TYPED.
 *
 * A yes or no Sheet that `ynOpen` (stmt/page.js) shuts BEFORE it runs its action loses what he typed at every refusal inside the action: no reason, a reason too short or too
 * long, a name in it, "Take back on its own", "Choose Bank or Cash first", "Back to Agreed goes with...", the figures refusals. A Sheet may now give a `hold`, asked before the Sheet shuts, which
 * answers the words that keep it open; the owner script's Change sheet and the Reason sheet a one-off asks give one. The check inside every Send is unchanged and stays the backstop. What is proved:
 *   H1  a take-back with no reason, a reason of two letters and one of 121 each leave the Sheet standing, say why in its foot above its two answers, send nothing and keep the figures he typed
 *   H2  a name from the vault in the reason is refused the same way saying the reason, the Sheet standing with it; a clean reason sends the take-back once and shuts the Sheet
 *   H3  the rest of the Change sheet's refusals keep it open too: Take back on its own, Choose Bank or Cash first, Back to Agreed goes with..., Change a figure first
 *   H4  the hold says what the check inside Send says, in the same words: each case is read from the hold, then the hold is taken off and Send tapped, and the card says the same
 *   H5  the refusal stands until he changes something in the Sheet, then goes
 *   H6  the Reason sheet a one-off asks keeps itself open with a name in the reason, says so in its foot, and a clean reason sends
 *   H7  a Sheet with no hold shuts on its action as it always did (Salt Admin's Decline sheet), and the customer's Cancel sheet draws no hold (test/counter-confirm-sheets.mjs)
 * Every code, name and password is invented (rule 2). Every assertion is red under its own mutation (test/sheet-hold.mutations.json). */
import { richOwnerPage, byAct, changeSheet, POINTS_ANSWER } from "./maker-act.mjs";

const J = JSON.stringify;

export async function run({ ok, pageWork }) {
  const base = { u: "abcd-efgh", product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [] };
  const NS = " Nothing was sent.", WHY_SAID = "Say why it is taken back, in one line." + NS, NAMED = "A name or place from your vault is in the reason." + NS;
  const vault = "makerVaultAt=Date.now(); makerVault={base:null,names:{'VZ9-ZZZ':'Zaphod Xe Quill (Bukit Orlen)'},places:{},slip:null}";
  const SAY_OVER = "20 over the Ceiling of 175 at 1 unit. Give a reason and it stands as a one-off.";
  const q = await richOwnerPage({ pageWork, probe: true, bare: true,
    review: (j) => {
      j.orders.push({ ...base, id: "ord-h1", status: "done", mode: "collect", qty: 1, total: 100, moved: 1, paid: 100 },
        { ...base, id: "ord-h2", status: "acknowledged", mode: "collect", qty: 1, total: 120 },
        { ...base, id: "ord-h3", status: "ready", mode: "collect", qty: 2, total: 200, moved: 0, point: "A2" },
        { ...base, id: "ord-h4", status: "acknowledged", mode: "collect", qty: 1, total: 150 },
        { ...base, id: "ord-h5", status: "ready", mode: "collect", qty: 2, total: 200, moved: 0, point: "A2" },
        { ...base, id: "ord-h6", status: "ready", mode: "deliver", qty: 2, total: 200, delivery: 5, moved: 0 });
      return j;
    },
    extra: (route, body) => POINTS_ANSWER(route) || (/[/]ord-h4[/]restate$/.test(route) && body && body.total > 175 && !body.oneOff
      ? { refuse: SAY_OVER, detail: { outside: { side: "over", by: 20, floor: 65, ceiling: 175 } } } : undefined) });
  try {
    const d = q.d, w = q.w;
    await q.work.quiet();
    byAct(d, "nav.orders").click(); await q.work.quiet();
    const cardOf = (id) => [...d.querySelectorAll("#makerReview [data-maker-card]")].find((c) => c.getAttribute("data-maker-card") === id) || null;
    const find = async (id) => { for (const pt of ["todo", "open", "done"]) { if (cardOf(id)) return; byAct(d, "part.orders." + pt).click(); await q.work.quiet(); const r = byAct(d, "order.open", id); if (r) { r.click(); await q.work.quiet(); } } };
    const sentTo = (id, kind) => q.posts.filter((x) => x.route === "/all/maker/orders/" + id + "/" + kind).map((x) => x.body);
    const cardSays = (id) => ((cardOf(id) || d).querySelector("[data-maker-say]") || { textContent: "" }).textContent;
    const sheetOf = () => d.getElementById("ynSheet");
    const saidIn = (sh) => { const n = sh && sh.querySelector("#ynSay"); return n ? n.textContent : ""; };
    const set = (sh, act, v) => q.type(byAct(sh, act), String(v));
    await w.__owner("makerVaultAt=Date.now(); makerVault={base:null,names:{},places:{},slip:null}");

    /* one case: the Sheet opened and filled, Send tapped with the hold on; then read what the hold says, taken off, Send tapped again, and what the card says after the check inside Send */
    const tryCase = async (id, o, fill) => {
      await find(id);
      let sh = await changeSheet(q, cardOf(id), { ...o, go: false });
      if (fill) await fill(sh);
      const go = d.getElementById("ynGo"), before = q.posts.length;
      const typed = ["order.amend-total", "order.change-paid-so-far", "order.change-why", "order.change-handed"].map((a) => { const e = byAct(sh, a); return e ? e.value : null; });
      go.click(); await q.work.quiet();
      const held = { open: sheetOf() === sh && sh.isConnected, said: saidIn(sh), posted: q.posts.length - before, typed: ["order.amend-total", "order.change-paid-so-far", "order.change-why", "order.change-handed"].map((a) => { const e = byAct(sh, a); return e ? e.value : null; }), typedBefore: typed,
        foot: [...sh.lastElementChild.children].map((x) => x.id) };
      /* the backstop: the hold taken off, so Send reaches the check inside it, which closes the Sheet and says on the card */
      const hold = w.__owner("yn.hold ? yn.hold() : null");
      w.__owner("yn.hold=null");
      d.getElementById("ynGo").click(); await q.work.quiet();
      const back = { shut: !sheetOf(), said: cardSays(id) };
      return { held, hold, back };
    };
    const kept = (r) => r.held.open && r.held.posted === 0 && J(r.held.typed) === J(r.held.typedBefore);
    const sameWords = (r) => r.hold === r.held.said && r.back.shut && r.back.said === r.held.said;

    /* H1 */
    const none = await tryCase("ord-h1", {}, (sh) => { set(sh, "order.change-paid-so-far", 60); });
    const short = await tryCase("ord-h1", {}, (sh) => { set(sh, "order.change-paid-so-far", 60); set(sh, "order.change-why", "ab"); });
    const long = await tryCase("ord-h1", {}, (sh) => { set(sh, "order.change-paid-so-far", 60); set(sh, "order.change-why", "x".repeat(121)); });
    ok(kept(none) && none.held.said === WHY_SAID && kept(short) && short.held.said === WHY_SAID && kept(long) && long.held.said === WHY_SAID
      && J(none.held.foot) === J(["ynSay", "ynGo", "ynKeep"]) && none.held.typed[1] === "60" && sentTo("ord-h1", "lower").length === 0,
    "H1: a take-back with no reason, one of two letters and one of 121 each leave the Sheet standing with the figure he typed, say why in its foot above Send and Not now, and send nothing: " + J([none.held, short.held.said, long.held.said]));

    /* H2 */
    await w.__owner(vault);
    const named = await tryCase("ord-h1", {}, (sh) => { set(sh, "order.change-paid-so-far", 60); set(sh, "order.change-why", "Zaphod paid twice"); });
    ok(kept(named) && named.held.said === NAMED && named.held.typed[2] === "Zaphod paid twice" && sentTo("ord-h1", "lower").length === 0,
      "H2: a name from the vault in the reason is refused saying the reason, the Sheet standing with the words as typed and nothing sent: " + J(named.held));
    await find("ord-h1");
    const sh2 = await changeSheet(q, cardOf("ord-h1"), { go: false });
    set(sh2, "order.change-paid-so-far", 60); set(sh2, "order.change-why", "Zaphod paid twice");
    d.getElementById("ynGo").click(); await q.work.quiet();
    const stillOpen = sheetOf() === sh2 && !!saidIn(sh2);
    set(sh2, "order.change-why", "paid twice by mistake");
    d.getElementById("ynGo").click(); await q.work.quiet();
    const lowers = sentTo("ord-h1", "lower");
    ok(stillOpen && lowers.length === 1 && lowers[0].why === "paid twice by mistake" && lowers[0].paid === 60 && !sheetOf(),
      "H2: with the name out of the reason the same Sheet sends the take-back once and shuts: " + J([stillOpen, lowers, !sheetOf()]));
    await w.__owner("makerVaultAt=Date.now(); makerVault={base:null,names:{},places:{},slip:null}");

    /* H3 */
    const alone = await tryCase("ord-h1", { total: 90 }, (sh) => { set(sh, "order.change-paid-so-far", 60); set(sh, "order.change-why", "paid twice by mistake"); });
    const road = await tryCase("ord-h3", {}, (sh) => { set(sh, "order.change-paid", 20); });
    const fig = await tryCase("ord-h4", {}, null);
    const agreed = await tryCase("ord-h5", {}, (sh) => { set(sh, "order.change-stage", "back"); set(sh, "order.change-paid", 5); byAct(sh, "order.change-by", "cash").click(); });
    const choose = await tryCase("ord-h6", { way: "collect" }, null);
    ok(kept(choose) && choose.held.said === "Choose the point they collect at." + NS && kept(alone) && alone.held.said === "Take back on its own: send the other changes once it has gone." + NS
      && kept(road) && road.held.said === "Choose Bank or Cash first." + NS
      && kept(fig) && fig.held.said === "Change a figure first."
      && kept(agreed) && agreed.held.said === "Back to Agreed goes with a change of terms or a bank payment alone." + NS,
    "H3: Take back on its own, Choose Bank or Cash first, Change a figure first, Back to Agreed goes with... and the point to choose each leave the Sheet standing and say so in its foot: " + J([alone.held.said, road.held.said, fig.held.said, agreed.held.said, choose.held.said, [alone, road, fig, agreed, choose].map(kept)]));

    /* H4 */
    ok([none, short, long, alone, road, fig, agreed, choose].every(sameWords),
      "H4: the hold says what the check inside Send says, word for word, and with the hold off Send shuts the Sheet and the card says it, as before: " + J([none, short, long, alone, road, fig, agreed, choose].map((r) => [r.hold, r.held.said, r.back])));

    /* H5: an input alone, then a change alone, takes the line down (a browser fires both for a typed key and for a chosen option, a script may fire one) */
    await find("ord-h1");
    const sh5 = await changeSheet(q, cardOf("ord-h1"), { go: false });
    set(sh5, "order.change-paid-so-far", 60);
    d.getElementById("ynGo").click(); await q.work.quiet();
    const up = !!saidIn(sh5);
    const why5 = byAct(sh5, "order.change-why"); why5.value = "x"; why5.dispatchEvent(new w.Event("input", { bubbles: true }));
    const down = !saidIn(sh5) && sheetOf() === sh5;
    d.getElementById("ynGo").click(); await q.work.quiet();
    const up2 = !!saidIn(sh5);
    byAct(sh5, "order.amend-way").dispatchEvent(new w.Event("change", { bubbles: true }));
    const down2 = !saidIn(sh5) && sheetOf() === sh5;
    d.getElementById("ynKeep").click(); await q.work.quiet();
    ok(up && down && up2 && down2, "H5: the refusal stands in the foot until he changes something in the Sheet, an input or a change, then goes: " + J([up, down, up2, down2]));

    /* H6 */
    await w.__owner(vault);
    await find("ord-h4");
    const reasonSheet = async (text) => {
      await changeSheet(q, cardOf("ord-h4"), { total: 195 });
      const sh = sheetOf(), line = byAct(d, "order.amend-reason", "ord-h4");
      if (!line) return { err: "no Reason line" };
      q.type(line, text);
      const before = q.posts.length; d.getElementById("ynGo").click(); await q.work.quiet();
      return { open: sheetOf() === sh && sh.isConnected, said: saidIn(sh), posted: q.posts.length - before, value: line.value };
    };
    const r1 = await reasonSheet("Zaphod agreed by phone");
    const oneOffs = () => sentTo("ord-h4", "restate").filter((b) => b.oneOff !== undefined);
    const stuck = r1.open && r1.said === NAMED && r1.posted === 0 && r1.value === "Zaphod agreed by phone" && oneOffs().length === 0;
    const line6 = byAct(d, "order.amend-reason", "ord-h4"); q.type(line6, "rare lot, agreed by phone"); d.getElementById("ynGo").click(); await q.work.quiet();
    ok(stuck && oneOffs().length === 1 && oneOffs()[0].oneOff === "rare lot, agreed by phone" && !sheetOf(),
      "H6: the Reason sheet a one-off asks stays open with a name in the reason, says so in its foot and sends nothing; a clean reason sends and shuts it: " + J([r1, oneOffs()]));
    await w.__owner("makerVaultAt=Date.now(); makerVault={base:null,names:{},places:{},slip:null}");

    /* H7 */
    await find("ord-h2");
    const decline = byAct(cardOf("ord-h2"), "order.decline") || byAct(cardOf("ord-h2"), "order.cancel");
    if (decline) { decline.click(); await q.work.quiet(); }
    const dsh = sheetOf(), noHold = w.__owner("yn&&yn.hold"), before7 = q.posts.length;
    if (dsh) { d.getElementById("ynGo").click(); await q.work.quiet(); }
    ok(!!decline && !!dsh && noHold === null && !sheetOf() && !d.getElementById("ynSay") && q.posts.length > before7,
      "H7: a Sheet with no hold (the Decline sheet) shuts on its action and sends, as it always did: " + J([!!decline, !!dsh, noHold, !sheetOf(), q.posts.length - before7]));
  } catch (e) { ok(false, "H1 stopped on an error: " + (e && e.stack)); } finally { q.w.close(); }
}
