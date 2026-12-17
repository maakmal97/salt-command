/* test/reason-tiles.mjs: A TAKE-BACK'S REASONS ARE OPTION TILES (09 Dec 2026, his yes to the first follow-up of v1595: "fixed reason chips, which need no vault").
 *
 * Salt Admin's Change sheet takes back what is paid or handed over with his reason, read against the vault before it leaves, so with the vault shut (it shuts whenever the page is hidden) every
 * take-back waited on it. The reasons most often given are now the system's Option tiles above the field (makerWhy, the component Decline and Cancel draw): Returned, Wrong item and Damaged
 * for goods taken back, Paid twice and Refunded for money, and Other. A tile puts the page's own words in the field; they are fixed strings of this page and never a name, so a reason that is
 * one of them needs no vault (reasonOwn, read by reasonWords and the gate), and anything else typed, Other's words included, is read against the vault as before. What is proved:
 *   T1  the tiles stand above the field only with a take-back in the Sheet, each kind its own: goods, money, both; Other with each; a control each with a stable data-act
 *   T2  a tile fills the field with its words and is the one picked; typing clears the pick; Other empties the field of a tile's words and leaves the cursor in it
 *   T3  a take-back by a tile alone goes with the vault shut: no gate, Send open, one /lower with the tile's words, the Sheet shut
 *   T4  words typed, or a tile's words with more typed after, wait for the vault as before: the gate, Send shut, what he typed kept (N10 holds the rest of the gate)
 *   T5  Other, then a name typed with the vault open, is refused in the Sheet, which stays open
 *   T6  a tile whose kind has gone (money taken back alone, then the money put back) lets go of its words
 *   T7  Decline's and Cancel's tiles are as they were: their legend, their three lines and the field of their own
 * Every code, name and password is invented (rule 2). Every assertion is red under its own mutation (test/reason-tiles.mutations.json). */
import { richOwnerPage, byAct, changeSheet } from "./maker-act.mjs";

const J = JSON.stringify;

export async function run({ ok, pageWork }) {
  const base = { u: "abcd-efgh", product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [] };
  const NAMED = "A name or place from your vault is in the reason. Nothing was sent.";
  const open = "makerVault={base:null,names:{'VZ9-ZZZ':'Zaphod Xe Quill (Bukit Orlen)'},places:{},slip:null}", shut = "makerVault=null;makerVaultNotify()";
  const q = await richOwnerPage({ pageWork, probe: true, bare: true,
    review: (j) => { j.orders.push({ ...base, id: "ord-t1", status: "done", mode: "collect", qty: 4, total: 400, moved: 4, paid: 400 }, { ...base, id: "ord-t2", status: "acknowledged", mode: "collect", qty: 1, total: 120 }); return j; } });
  try {
    const d = q.d, w = q.w;
    await q.work.quiet();
    byAct(d, "nav.orders").click(); await q.work.quiet();
    const cardOf = (id) => [...d.querySelectorAll("#makerReview [data-maker-card]")].find((c) => c.getAttribute("data-maker-card") === id) || null;
    const find = async (id) => { for (const pt of ["todo", "open", "done"]) { if (cardOf(id)) return; byAct(d, "part.orders." + pt).click(); await q.work.quiet(); const r = byAct(d, "order.open", id); if (r) { r.click(); await q.work.quiet(); } } };
    const sheetOf = () => d.getElementById("ynSheet");
    const lowers = () => q.posts.filter((x) => x.route === "/all/maker/orders/ord-t1/lower").map((x) => x.body);
    const set = (sh, act, v) => q.type(byAct(sh, act), String(v));
    const shown = (n) => !!n && !n.hidden && !n.closest("[hidden]");
    const opened = async () => { await find("ord-t1"); return changeSheet(q, cardOf("ord-t1"), { go: false }); };
    const tiles = (sh) => [...sh.querySelectorAll("[data-why]")].filter(shown).map((l) => l.getAttribute("data-why"));
    const field = (sh) => byAct(sh, "order.change-why");
    const tile = (sh, k) => byAct(sh, "order.change-why-" + k);
    const GATE = (sh) => byAct(sh, "vault.unlock", "change:ord-t1");
    await w.__owner(open);

    /* T1 */
    let sh = await opened();
    const idle = tiles(sh), idleSet = shown(sh.querySelector("fieldset.amb-options"));
    set(sh, "order.change-paid-so-far", 60);
    const money = tiles(sh);
    set(sh, "order.change-handed", 0);
    const both = tiles(sh);
    set(sh, "order.change-paid-so-far", 400);
    const goods = tiles(sh);
    const acts = [...sh.querySelectorAll("[data-why] input")].map((r) => r.getAttribute("data-act"));
    const fs = sh.querySelector("fieldset.amb-options"), leg = fs && fs.querySelector("legend");
    ok(idle.length === 0 && idleSet === false && J(goods) === J(["returned", "wrong", "damaged", "other"]) && J(money) === J(["twice", "refunded", "other"])
      && J(both) === J(["returned", "wrong", "damaged", "twice", "refunded", "other"]) && J(acts) === J(["returned", "wrong", "damaged", "twice", "refunded", "other"].map((k) => "order.change-why-" + k))
      && !!fs && !!leg && leg.textContent === "Why it is taken back" && !!fs.nextElementSibling,
    "T1: the tiles stand over the field only with a take-back in the Sheet: goods give Returned, Wrong item, Damaged, money Paid twice, Refunded, both all five, and Other with each, each a control with a stable act: " + J([idle, idleSet, goods, money, both, acts, leg && leg.textContent]));

    /* T2 */
    tile(sh, "damaged").click();
    const filled = field(sh).value, picked = tile(sh, "damaged").checked;
    q.type(field(sh), "Arrived damaged. Two bags");
    const cleared = !tile(sh, "damaged").checked && field(sh).value === "Arrived damaged. Two bags";
    tile(sh, "returned").click(); const second = field(sh).value, only = !tile(sh, "damaged").checked && tile(sh, "returned").checked;
    tile(sh, "other").click();
    const emptied = field(sh).value === "" && d.activeElement === field(sh);
    q.type(field(sh), "left at the door"); tile(sh, "other").click();
    const kept = field(sh).value === "left at the door";
    /* the five fixed strings, as the page writes them (money put in beside the goods so every tile is offered) */
    set(sh, "order.change-paid-so-far", 60);
    const texts = {}; for (const k of ["returned", "wrong", "damaged", "twice", "refunded"]) { tile(sh, k).click(); texts[k] = field(sh).value; }
    const fixed = J(texts) === J({ returned: "Returned by them.", wrong: "Wrong item sent.", damaged: "Arrived damaged.", twice: "Paid twice.", refunded: "Refunded to them." });
    ok(filled === "Arrived damaged." && picked && cleared && second === "Returned by them." && only && emptied && kept && fixed,
      "T2: a tile fills the field with its words and is the one picked, typing clears the pick, another tile replaces the words, and Other empties the field of a tile's words, leaves the cursor in it and keeps words he typed; each tile's words are its own fixed string: " + J([filled, picked, cleared, second, only, emptied, kept, texts]));
    d.getElementById("ynKeep").click(); await q.work.quiet();

    /* T3 */
    await w.__owner(shut);
    sh = await opened();
    set(sh, "order.change-handed", 0); tile(sh, "wrong").click();
    const go = d.getElementById("ynGo"), before = q.posts.length;
    const gateHidden = !shown(GATE(sh)) && go.disabled === false;
    go.click(); await q.work.quiet();
    const sent = lowers();
    ok(gateHidden && sent.length === 1 && sent[0].why === "Wrong item sent." && sent[0].moved === 0 && !sheetOf() && q.posts.length > before,
      "T3: with the vault shut a take-back by a tile alone shows no gate, leaves Send open and goes as one /lower with the tile's words: " + J([gateHidden, sent, !sheetOf()]));

    /* T4 */
    sh = await opened();
    set(sh, "order.change-handed", 0);
    const gateNone = !shown(GATE(sh)) && d.getElementById("ynGo").disabled === false;
    q.type(field(sh), "left at the door");
    const typed = shown(GATE(sh)) && d.getElementById("ynGo").disabled === false && field(sh).value === "left at the door";
    tile(sh, "returned").click();
    const tileAgain = !shown(GATE(sh)) && d.getElementById("ynGo").disabled === false;
    q.type(field(sh), "Returned by them. Zaphod");
    const more = shown(GATE(sh)) && d.getElementById("ynGo").disabled === false;
    q.type(field(sh), "  Returned by them.  ");
    const spaced = !shown(GATE(sh)) && d.getElementById("ynGo").disabled === false;
    ok(gateNone && typed && tileAgain && more && spaced,
      "T4: with the vault shut an empty reason and a tile's own words need no vault, words typed, or a tile's words with more after them, draw the gate (Send stays free, and asks for the vault when tapped: test/contact-log.mjs N10) with what he typed kept: " + J([gateNone, typed, tileAgain, more, spaced]));
    d.getElementById("ynKeep").click(); await q.work.quiet();

    /* T5 */
    await w.__owner(open);
    sh = await opened();
    set(sh, "order.change-handed", 0); tile(sh, "other").click(); q.type(field(sh), "Zaphod brought it back");
    const before5 = lowers().length; d.getElementById("ynGo").click(); await q.work.quiet();
    const said = (sh.querySelector("#ynSay") || { textContent: "" }).textContent;
    ok(sheetOf() === sh && said === NAMED && lowers().length === before5 && field(sh).value === "Zaphod brought it back",
      "T5: Other, then a name typed with the vault open, is refused in the Sheet, which stays open with the words as typed and nothing sent: " + J([sheetOf() === sh, said, lowers().length - before5]));
    d.getElementById("ynKeep").click(); await q.work.quiet();

    /* T6 */
    sh = await opened();
    set(sh, "order.change-paid-so-far", 60); set(sh, "order.change-handed", 0);
    tile(sh, "twice").click();
    const had = field(sh).value === "Paid twice.";
    set(sh, "order.change-paid-so-far", 400);
    const gone = field(sh).value === "" && !tile(sh, "twice").checked && J(tiles(sh)) === J(["returned", "wrong", "damaged", "other"]);
    tile(sh, "returned").click(); set(sh, "order.change-handed", 4); set(sh, "order.change-paid-so-far", 60);
    const hid = field(sh).value === "" && J(tiles(sh)) === J(["twice", "refunded", "other"]);
    q.type(field(sh), "Returned by them.");
    const mine = field(sh).value === "Returned by them.";   /* words he typed that are a gone tile's own are his, and stay */
    ok(had && gone && hid && mine, "T6: a tile whose kind has gone lets go of its words: money put back empties Paid twice, and goods put back empties Returned; words he typed that are a gone tile's own stay: " + J([had, gone, hid, mine]));
    d.getElementById("ynKeep").click(); await q.work.quiet();

    /* T7 */
    await find("ord-t2");
    const decline = byAct(cardOf("ord-t2"), "order.decline") || byAct(cardOf("ord-t2"), "order.cancel");
    if (decline) { decline.click(); await q.work.quiet(); }
    const dsh = sheetOf(), dl = dsh && dsh.querySelector("fieldset.amb-options > legend"), dk = dsh ? [...dsh.querySelectorAll("fieldset.amb-options .amb-option__title")].map((n) => n.textContent) : [];
    const own = dsh && byAct(dsh, "order.reason", "ord-t2");
    ok(!!decline && !!dl && dl.textContent === "Tell them why (optional)" && J(dk) === J(["Prices changed"]) && !!own && !dsh.querySelector("[data-act^=\"order.change-why\"]"),
      "T7: Decline's tiles are as they were (no stock line since 17 Dec 2026, pre-order), its legend, its lines and a field of its own: " + J([!!decline, dl && dl.textContent, dk, !!own]));
  } catch (e) { ok(false, "T1 stopped on an error: " + (e && e.stack)); } finally { q.w.close(); }
}
