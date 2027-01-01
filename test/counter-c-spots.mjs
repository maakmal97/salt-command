/* test/counter-c-spots.mjs: SPOTS ON THE PHONE (an address as plain text or a map link,
 * or the exact location (GPS), and a label; nothing else).
 *
 * A delivery's Where to is the spots kept on this phone for this account (localStorage salt-spots:<username>), at most three, none
 * picked when the sheet opens unless one is kept, Review waiting until one is. Add a spot asks a name (its grey suggestion Home, Shop
 * or Work) and an address typed or a map link pasted, or Use my location; the spot is kept by itself; Remove drops one with no confirm;
 * Log out keeps them. Each check observes the signed-in page in jsdom (test/counter-b-kit.mjs) and was proved red by its own mutation
 * (test/counter-c-spots.mutations.json, tools/section.mjs).
 *   1  with none kept, the list holds Add a spot alone and Review waits, saying why
 *   2  the step asks a name and an address, Use my location beside it, and nothing else (no preset names, floor, area or save box)
 *   3  a name under two letters or an address under five is refused at Use this spot, saying which
 *   4  a spot added is picked, kept under this account's key as name and address, and Review goes; its name is the order's place
 *   5  one kept spot is picked on opening and reaches the check as Address, Shared, sealed; 5b two open with none picked;
 *      5c Home's Order again on a delivery (its row reads As last time, to the place) picks the one kept under that name (27 Dec 2026)
 *   6  a pasted map link takes the address's place: the field gives way to the line and Remove, and the spot keeps the point alone
 *   7  each spot's Edit is named for it and is 44px, as is Remove
 *   8  at three kept, Add a spot gives way to the line; Remove drops one with no confirm
 *   9  two usernames keep two lists; Log out keeps this account's
 *   10 a store that throws still gives Add a spot, and the spot serves this order alone
 *   11 a spot kept in the older shape (an area and a floor or unit) is read back with them as its address
 *   12 a new spot's name comes filled as Home
 *   13 a link no reader takes is kept whole as the address, over 200 characters, and they are told we will open it
 *   14 a placed collection changed to a delivery says how to give its exact spot, since a change carries none
 * WHERE TO LEAVE IT IF WE DO NOT MEET THEM (his word of 29 Dec 2026):
 *   15 a new delivery asks it under the spots, says why, and Review waits for it, a tap on Review going to the field
 *   16 it is on the check and kept with its spot on this phone, so the next delivery there comes with it filled
 *   17 a spot never takes the line of the one picked before it, and each keeps its own
 *   18 (the review) a line typed while their location is read stays, and one typed for a spot is kept when another is tapped */
import { open, ord, done, ago, txt, startAt, leaveAt, LEAVE } from "./counter-b-kit.mjs";
import { EN } from "../stmt/words.js";

const KEY = "salt-spots:abcd-efgh";

export async function run({ ok, pageWork }) {
  const pages = [];
  const page = async (o) => { const p = await open(Object.assign({ pageWork }, o)); pages.push(p); return p; };
  const sheet = async (p) => { p.d.querySelector('button[data-t="order"]').click(); await p.settle(); await startAt(p.d); await p.settle();
    p.d.querySelector('#osheet [data-k="mode:1"]').click(); p.d.querySelector('#osheet [data-k="win:0"]')?.click(); await p.settle(); };
  const close = async (p) => { p.d.querySelector('#osheet [data-k="close"]').click(); await p.settle(); };
  const list = (p) => [...p.d.querySelectorAll("#osheet .ospot")].map((r) => ({ label: txt(r.querySelector(".amb-option__title")), on: r.querySelector("input").checked, edit: r.querySelector(".ospot__edit").getAttribute("aria-label") }));
  const review = (p) => p.d.getElementById("oGo");
  const typeIn = (p, id, v) => { const x = p.d.getElementById(id); x.value = v; x.dispatchEvent(new p.w.Event("input", { bubbles: true })); };
  const add = async (p, { name = "Home", addr = "12 Jalan Veloria", leave = LEAVE } = {}) => {
    const go = p.d.getElementById("spAdd"); if (!go) return false;
    go.click(); await p.settle();
    typeIn(p, "spName", name); if (addr) typeIn(p, "spAddr", addr); await p.settle();
    p.d.getElementById("spUse").click(); await p.settle();
    if (leave) { leaveAt(p.d, p.w, leave); await p.settle(); }
    return true;
  };
  const stored = (p, k = KEY) => { try { return JSON.parse(p.w.localStorage.getItem(k) || "[]"); } catch (e) { return "unreadable"; } };
  try {
    /* ---- 1 ---- */
    const A = await page({ orders: [ord("s0", "done", ago(300))] });
    let confirms = 0; A.w.confirm = () => { confirms++; return true; };
    await sheet(A);
    ok(list(A).length === 0 && !!A.d.getElementById("spAdd") && review(A).getAttribute("aria-disabled") === "true" && txt(A.d.querySelector("#osheet .ototal")).includes(EN["sp.why"]),
      "with none kept, Where to holds Add a spot alone and Review waits, saying why");
    /* ---- 2 ---- */
    A.d.getElementById("spAdd").click(); await A.settle();
    const nm = A.d.getElementById("spName"), ad = A.d.getElementById("spAddr");
    const inputs = [...A.d.querySelectorAll("#osheet .amb-sheet__body input, #osheet .amb-sheet__body textarea")].map((x) => x.id);
    ok(nm && nm.placeholder === "Home, Shop or Work" && ad && ad.placeholder === "Type the address, or paste a map link" && !!A.d.getElementById("oPinHere")
      && JSON.stringify(inputs) === JSON.stringify(["spName", "spAddr"]) && !A.d.querySelector('#osheet [data-k^="spn:"]') && !A.d.getElementById("spSave") && !A.d.getElementById("spUnit") && !A.d.getElementById("oWhere"),
      "Add a spot asks a name and an address, with Use my location, and nothing else: " + JSON.stringify(inputs));
    /* ---- 3 ---- */
    typeIn(A, "spName", "H"); typeIn(A, "spAddr", "12 Jalan Veloria"); await A.settle();
    const short = [A.d.getElementById("spUse").disabled, txt(A.d.querySelector("#osheet .osheet__foot .ototal"))];
    typeIn(A, "spName", "Home"); typeIn(A, "spAddr", "12"); await A.settle();
    const noAddr = [A.d.getElementById("spUse").disabled, txt(A.d.querySelector("#osheet .osheet__foot .ototal"))];
    ok(short[0] && /Give the spot a name\./.test(short[1]) && noAddr[0] && /Type the address, or use your location\./.test(noAddr[1]),
      "a name under two letters or an address under five is refused, saying which: " + JSON.stringify([short, noAddr]));
    A.d.querySelector('#osheet [data-k="back"]').click(); await A.settle();
    /* ---- 4 ---- */
    await add(A, { name: "Home", addr: "12 Jalan Veloria, Block B" });
    const s4 = stored(A);
    ok(JSON.stringify(list(A).map((x) => [x.label, x.on])) === JSON.stringify([["Home", true]]) && review(A).getAttribute("aria-disabled") !== "true"
      && s4.length === 1 && s4[0].label === "Home" && s4[0].addr === "12 Jalan Veloria, Block B" && !("place" in s4[0]) && !("unit" in s4[0]),
      "a spot added is picked, kept as its name and address, and Review goes: " + JSON.stringify(s4));
    /* ---- 5 ---- */
    await close(A); await sheet(A);
    const fresh = list(A);
    leaveAt(A.d); await A.settle();
    review(A).click(); await A.settle();
    const chk = txt(A.d.getElementById("osheet"));
    ok(fresh.length === 1 && fresh[0].on && /Address/.test(chk) && /Shared, sealed/.test(chk) && !/Jalan/.test(chk),
      "one kept spot is picked on opening and reaches the check as Address, sealed, never its words: " + JSON.stringify(fresh));
    await close(A);
    /* ---- 5b ---- */
    const kept1 = A.w.localStorage.getItem(KEY);
    A.w.localStorage.setItem(KEY, JSON.stringify([{ id: "a1", label: "Shop", addr: "3 Jalan Veloria" }, { id: "a2", label: "Home", addr: "9 Lorong Orlen" }]));
    await sheet(A);
    const two = list(A);
    ok(two.length === 2 && two.every((x) => !x.on) && review(A).getAttribute("aria-disabled") === "true",
      "with two kept a new sheet opens with none picked and Review waits: " + JSON.stringify(two));
    await close(A); A.w.localStorage.setItem(KEY, kept1);
    /* ---- 5c ---- */
    {
      const C = await page({ orders: [done("s1", ago(300), { mode: "deliver", place: "Home" })] });
      C.w.localStorage.setItem(KEY, JSON.stringify([{ id: "a1", label: "Shop", addr: "3 Jalan Veloria" }, { id: "a2", label: "Home", addr: "9 Lorong Orlen" }]));
      const pill = C.d.querySelector("#hAgain [data-hagain]");
      const said = pill ? txt(pill.closest(".amb-row")) : "";
      if (pill) { pill.click(); await C.settle(); }
      /* with nothing left to ask it opens on the check: Change shows the spot it picked */
      const back = C.d.querySelector('#osheet [data-k="back"]');
      if (back && !C.d.querySelector("#osheet .ospot")) { back.click(); await C.settle(); }
      const fromHome = list(C);
      ok(/As last time, to Home/.test(said) && JSON.stringify(fromHome.map((x) => [x.label, x.on])) === JSON.stringify([["Shop", false], ["Home", true]]),
        "Order again to their last place picks the spot kept under that name: " + JSON.stringify([said, fromHome]));
      await close(C);
    }
    /* ---- 6 ---- */
    await sheet(A);
    A.d.getElementById("spAdd").click(); await A.settle();
    typeIn(A, "spName", "Store"); typeIn(A, "spAddr", "https://maps.google.com/?q=3.1390,101.6869"); await A.settle();
    const linkState = [!A.d.getElementById("spAddr"), !!A.d.getElementById("oPinOff"), txt(A.d.querySelector("#osheet .opin"))];
    A.d.getElementById("spUse").click(); await A.settle();
    const s6 = stored(A).filter((s) => s.label === "Store")[0];
    ok(linkState[0] && linkState[1] && /Your link is ready/.test(linkState[2]) && s6 && s6.addr === "" && s6.pt && Math.abs(s6.pt.lat - 3.139) < 1e-6,
      "a pasted map link takes the address's place and the spot keeps the point alone: " + JSON.stringify([linkState, s6]));
    /* ---- 7 ---- */
    const ed = A.d.querySelector('#osheet [data-k="spotedit:0"]');
    const P = await import("../stmt/page.js?" + Date.now()), css = P.landingPage("abcd-efgh", "n", null).replace(/\/\*[\s\S]*?\*\//g, "");
    /* the controls of the step are the system's pills (44px by its own token on a small one) and its action */
    ok(ed && ed.getAttribute("aria-label") === "Edit Home" && ed.classList.contains("amb-pill") && ed.classList.contains("amb-pill--sm") && A.d.getElementById("spAdd") && A.d.getElementById("spAdd").classList.contains("amb-pill")
      && /[.]amb-pill--sm \{ min-height: var\(--amb-tap\)/.test(css),
      "each spot's Edit is named for it and every control of the step is 44px: " + (ed && ed.getAttribute("aria-label")));
    /* ---- 8 ---- */
    await close(A); await sheet(A);
    await add(A, { name: "Mum's", addr: "7 Jalan Kelvar" }); await close(A); await sheet(A);
    const three = list(A).length, full = txt(A.d.getElementById("spFull")), noAdd = !A.d.getElementById("spAdd");
    const e1 = A.d.querySelector('#osheet [data-k="spotedit:1"]'); if (e1) { e1.click(); await A.settle(); }
    const rmv = A.d.getElementById("spRemove"); if (rmv) { rmv.click(); await A.settle(); }
    ok(three === 3 && noAdd && full === "Three saved. Remove one to add another." && JSON.stringify(stored(A).map((s) => s.label)) === JSON.stringify(["Home", "Mum's"]) && confirms === 0 && !!A.d.getElementById("spAdd"),
      "at three kept Add a spot gives way to the line, and Remove drops one with no confirm: " + JSON.stringify(stored(A).map((s) => s.label)));
    await close(A);
    /* ---- 9 ---- */
    A.w.localStorage.setItem("salt-spots:wxyz-abcd", JSON.stringify([{ id: "x1", label: "Other", addr: "1 Jalan Nowhere" }]));
    await sheet(A);
    const mine = list(A).map((x) => x.label);
    await close(A);
    const lock = A.d.getElementById("lock"); lock.click(); lock.click(); await A.settle();
    ok(JSON.stringify(mine) === JSON.stringify(["Home", "Mum's"]) && stored(A).length === 2 && stored(A, "salt-spots:wxyz-abcd").length === 1,
      "another username's spots are not this account's, and Log out keeps them: " + JSON.stringify({ mine, kept: stored(A).length }));
    /* ---- 10 ---- */
    const B = await page({ orders: [ord("s9", "done", ago(300))] });
    const real = B.w.Storage.prototype.getItem;
    B.w.Storage.prototype.getItem = function (k) { if (String(k).indexOf("salt-spots:") >= 0) throw new Error("SecurityError"); return real.call(this, k); };
    await sheet(B);
    const hadAdd = !!B.d.getElementById("spAdd");
    await add(B, { name: "Home", addr: "12 Jalan Veloria" });
    const once = list(B);
    ok(hadAdd && once.length === 1 && once[0].on && review(B).getAttribute("aria-disabled") !== "true",
      "a store that throws still gives Add a spot, and the spot serves this order alone: " + JSON.stringify(once));
    B.w.Storage.prototype.getItem = real;
    /* ---- 11 ---- */
    {
      const D = await page({ orders: [ord("s2", "done", ago(300))] });
      D.w.localStorage.setItem(KEY, JSON.stringify([{ id: "o1", label: "Shop", place: "Veloria", unit: "Level 2" }]));
      await sheet(D);
      const row = D.d.querySelector("#osheet .ospot .amb-option__sub");
      /* a spot with no point says it is the address only */
      ok(list(D).length === 1 && list(D)[0].on && txt(row) === "Level 2, Veloria \u00b7 " + EN["sp.noPt"],
        "a spot kept before 11 Nov 2026 is read back with its floor and area as its address: " + txt(row));
      await close(D);
    }
    /* ---- 12, 13 (D1 and D2) ---- */
    {
      const E = await page({ orders: [ord("s3", "done", ago(300))] });
      await sheet(E);
      E.d.getElementById("spAdd").click(); await E.settle();
      const named = E.d.getElementById("spName").value;
      const link = "Gate https://share.invented.test/p/" + "q".repeat(300);
      typeIn(E, "spAddr", link); E.d.getElementById("spAddr").dispatchEvent(new E.w.Event("change", { bubbles: true })); await E.settle();
      const hint = txt(E.d.getElementById("spHint")), go = !E.d.getElementById("spUse").disabled;
      E.d.getElementById("spUse").click(); await E.settle();
      const kept = stored(E, "salt-spots:abcd-efgh")[0], shown = txt(E.d.querySelector("#osheet .ospot .amb-option__sub"));
      ok(named === "Home" && go && !!kept && kept.label === "Home",
        "12 a new spot's name comes filled as Home, so an address alone lets Use go: " + JSON.stringify([named, go, kept && kept.label]));
      ok(/We will open that link ourselves/.test(hint) && kept && kept.addr === link && !kept.pt && shown.split(" \u00b7 ")[0].length === 60 && shown.indexOf("Gate https://share.invented.test/p/") === 0
        && shown.endsWith(" \u00b7 " + EN["sp.noPt"]),
        "13 a link no reader takes is kept whole as the address, over 200 characters, said on the list in its first 60, and they are told we will open it: " + JSON.stringify([hint, kept && kept.addr.length, shown]));
      await close(E);
    }
    /* ---- 14: a placed collection changed to a delivery asks only its area, since a change carries no spot; it says how to give one ---- */
    {
      const F = await page({ orders: [ord("am1", "placed", ago(1))] });
      F.d.querySelector('button[data-t="order"]').click(); await F.settle();
      F.d.querySelector('#pOrder [data-row="am1"]').click(); await F.settle();
      const chg = [...F.d.querySelectorAll("#pOrder .oscreen button")].find((b) => b.textContent === EN["ord.amend"]);
      chg?.click(); await F.settle();
      const before = !!F.d.getElementById("oAmendNoPt");
      F.d.querySelector('#osheet [data-k="mode:1"]')?.click(); F.d.querySelector('#osheet [data-k="win:0"]')?.click(); await F.settle();
      ok(!!chg && !before && !!F.d.getElementById("oWhere") && txt(F.d.getElementById("oAmendNoPt")) === EN["sh.amendNoPt"],
        "14 a collection changed to a delivery asks its area and says how to give the exact spot: " + JSON.stringify([!!chg, before, txt(F.d.getElementById("oAmendNoPt"))]));
      await close(F);
    }
    /* ---- 15 to 17: where to leave it ---- */
    {
      const G = await page({ orders: [ord("s5", "done", ago(300))] });
      G.w.localStorage.setItem(KEY, JSON.stringify([{ id: "g1", label: "Home", addr: "12 Jalan Veloria" }]));
      await sheet(G);
      const f = G.d.getElementById("oLeave"), lab = f && G.d.querySelector('label[for="oLeave"]'), foot = () => txt(G.d.querySelector("#osheet .ototal"));
      const shut = [review(G).getAttribute("aria-disabled"), foot()];
      typeIn(G, "oLeave", "b"); const two = review(G).getAttribute("aria-disabled");
      review(G).click(); await G.settle();
      const at = G.d.activeElement && G.d.activeElement.id, stays = !G.d.getElementById("oPlace");
      ok(f && f.required && txt(lab) === "Where to leave it" && txt(G.d.getElementById("oLeaveHint")) === EN["sh.leaveHint"] && /do not meet you in person/.test(EN["sh.leaveHint"])
        && shut[0] === "true" && shut[1].includes(EN["sh.whyLeave"]) && two === "true" && at === "oLeave" && stays,
        "15 a new delivery asks where to leave it if we do not meet them, and Review waits for it and goes to it: " + JSON.stringify([txt(lab), shut, two, at, stays]));
      leaveAt(G.d, G.w, "  With the guard,  Gate Zarvo "); await G.settle();
      const opens = review(G).getAttribute("aria-disabled") !== "true";
      review(G).click(); await G.settle();
      const row = [...G.d.querySelectorAll("#osheet .amb-setting")].find((r) => txt(r.querySelector(".amb-setting__name")) === EN["sh.leaveRow"]);
      const kept = stored(G)[0];
      await close(G); await sheet(G);
      const again = G.d.getElementById("oLeave").value;
      ok(opens && row && txt(row.querySelector(".amb-setting__value")) === "With the guard, Gate Zarvo" && kept.leave === "With the guard, Gate Zarvo" && again === kept.leave && review(G).getAttribute("aria-disabled") !== "true",
        "16 it stands on the check, is kept with its spot, and the next delivery there comes with it filled: " + JSON.stringify([opens, row && txt(row), kept, again]));
      await add(G, { name: "Shop", addr: "3 Jalan Orlen", leave: "" });
      const other = G.d.getElementById("oLeave").value, waits = review(G).getAttribute("aria-disabled") === "true";
      leaveAt(G.d, G.w, "Behind the counter"); review(G).click(); await G.settle();
      const each = stored(G).map((s) => [s.label, s.leave]);
      G.d.querySelector('#osheet [data-k="back"]').click(); await G.settle();
      G.d.querySelectorAll('#osheet input[name="ospot"]')[0].click(); await G.settle();
      const back = G.d.getElementById("oLeave").value;
      ok(other === "" && waits && JSON.stringify(each) === JSON.stringify([["Home", "With the guard, Gate Zarvo"], ["Shop", "Behind the counter"]]) && back === "With the guard, Gate Zarvo",
        "17 another spot never takes the line of the one before it, and each keeps its own: " + JSON.stringify([other, waits, each, back]));
      await close(G);
      /* ---- 18 ---- */
      G.w.localStorage.setItem(KEY, JSON.stringify([{ id: "g1", label: "Home", addr: "12 Jalan Veloria" }]));
      let yes = null; Object.defineProperty(G.w.navigator, "geolocation", { configurable: true, value: { getCurrentPosition(y) { yes = y; } } });
      await sheet(G); typeIn(G, "oLeave", "By the lift");
      G.d.getElementById("spHere").click(); await G.settle(); typeIn(G, "oLeave", "With the guard");
      yes?.({ coords: { latitude: 3.1, longitude: 101.7, accuracy: 10 } }); await G.settle();
      const here = [G.d.getElementById("oLeave").value, review(G).getAttribute("aria-disabled") !== "true"];
      await close(G);
      G.w.localStorage.setItem(KEY, JSON.stringify([{ id: "g1", label: "Home", addr: "12 Jalan Veloria", leave: stored(G)[0].leave }, { id: "g2", label: "Work", addr: "9 Jalan Orlen" }]));
      const pickSpot = async (i) => { G.d.querySelectorAll('#osheet input[name="ospot"]')[i].click(); await G.settle(); return G.d.getElementById("oLeave").value; };
      await sheet(G); const home = await pickSpot(0); typeIn(G, "oLeave", "By the stairs"); const work = await pickSpot(1), home2 = await pickSpot(0);
      typeIn(G, "oLeave", "W"); await pickSpot(1); const home3 = await pickSpot(0); await close(G);
      await sheet(G); typeIn(G, "oLeave", "With my neighbour"); const first = await pickSpot(0);
      ok(JSON.stringify([here, home, work, home2, home3, first]) === JSON.stringify([["With the guard", true], "By the lift", "", "By the stairs", "By the stairs", "With my neighbour"]),
        "18 a line typed while their location is read stays, and one typed for a spot is there when they come back to it, a half-typed one never kept over it, and one typed before any spot is picked stands: " + JSON.stringify([here, home, work, home2, home3, first]));
      await close(G);
    }
  } finally { for (const p of pages) try { p.close(); } catch (e) { /* closed */ } }
}
