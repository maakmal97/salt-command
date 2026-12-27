/* test/order-stream-p8-order.mjs: ORDER IS WHERE EVERY ORDER STARTS. Each check red under its own mutation (test/order-stream-p8-order.mutations.json). The Counter page is the real
 * stmt/page.js in jsdom (test/counter-b-kit.mjs open()), every code and name invented:
 *   8a Prices is named Shop and stands second after Home; Orders' New order, Home's start rows and Home's Something else (27 Dec 2026, in place of
 *      Collect and Deliver) land on Shop, never on the sheet, a start row at its book with its size in focus
 *   8b a new order's sheet keeps the way, the place, when, the note and the check: no size is chosen in it; its lines are the basket's (or
 *      the size tapped), listed with their figures, and the units change on Order; opened on the way alone it lists none, offers no
 *      Review and closes with Done, keeping the way; nothing is filled in for them, a size tapped before included */
export async function run({ ok, pageWork }) {
  const K = await import("./counter-b-kit.mjs");
  const shown = (p) => !p.d.getElementById("pPrices").hidden && !!p.d.querySelector('#tabs button[data-t="prices"][aria-current="page"]');
  const sheet = (p) => p.d.getElementById("osheet");
  const pages = [];
  try {
    /* ---- 8a: the place ---- */
    const p = await K.open({ ok, pageWork }); pages.push(p);
    /* the bar and the rail are one tab bar, which Ambient stands up as the rail from 960px */
    const bar = [...p.d.querySelectorAll("#tabs .amb-tabbar button[data-t]")];
    ok(bar.length >= 4 && p.d.querySelectorAll("#tabs button[data-t]").length === bar.length && bar[0].getAttribute("data-t") === "home" && bar[1].getAttribute("data-t") === "prices" && K.txt(bar[1]) === "Shop",
      "8a Prices is named Shop (Order until 11 Nov 2026, his word) and stands second after Home, on the one tab bar: " + JSON.stringify(bar.map(K.txt)));
    ok(!p.d.body.innerHTML.includes(">Prices<"), "8a no place is named Prices any more");
    /* an account with nothing to order again: Home's start rows are the system's rows (data-hagain), and Something else under them (data-start) */
    const tile = p.d.querySelector("#pHome [data-hagain]");
    ok(!!tile, "the fixture: a Home with no order to repeat draws start rows");
    tile.click(); await p.settle();
    const focused = p.d.activeElement;
    ok(shown(p) && !sheet(p), "8a a start tile lands on Order and opens no sheet");
    /* plan version 9: the size is the book's stepper, set to the tile's size and in focus */
    ok(!!focused && focused.getAttribute("data-st") === "val" && focused.value === "1" && !!focused.closest(".pane") && !!focused.closest(".pane").querySelector(".pmark"),
      "8a the tile's size is in focus on Order, in its book's pane: " + (focused ? focused.className + " " + K.txt(focused) : "none"));
    p.d.querySelector('#tabs button[data-t="home"]').click(); await p.settle();
    const ways = () => [...p.d.querySelectorAll('#pHome [data-start]')].map((x) => x.getAttribute("data-start")).join();
    const other = p.d.querySelector('#pHome [data-start="other"]');
    ok(ways() === "other", "8a Home offers no way to choose, only Something else: " + ways());
    other.click(); await p.settle();
    const said = () => K.txt(p.d.getElementById("pWay"));
    ok(shown(p) && !sheet(p) && !/Collecting|Delivering/.test(said()), "8a Home's Something else lands on Shop, no sheet and no way chosen for them: " + said());
    p.d.querySelector('#tabs button[data-t="order"]').click(); await p.settle();
    const nb = p.d.getElementById("oNew");
    ok(!!nb, "the fixture: Orders offers New order");
    nb.click(); await p.settle();
    ok(shown(p) && !sheet(p), "8a Orders' New order lands on Order and opens no sheet");

    /* ---- 8b: the sheet ---- */
    /* a size tapped on Order opens the sheet on that line alone */
    await K.startAt(p, "salt", 2.5);
    const lines = () => [...p.d.querySelectorAll("#osheet [data-sheet-lines] .amb-row")];
    ok(!!sheet(p) && !p.d.querySelector('#osheet input[type="radio"][name^="osize"]') && !p.d.querySelector("#osheet .oany"),
      "8b a new order's sheet chooses no size: no size radios and no typed size");
    ok(lines().length === 1 && /2\.5 units/.test(K.txt(lines()[0])) && /250/.test(K.txt(lines()[0])), "8b the size tapped is the sheet's one line, with its figure: " + lines().map(K.txt));
    ok(/Change the units on Shop\./.test(K.txt(sheet(p))), "8b the sheet says the units change on Shop");
    ok(!!p.d.getElementById("oGo") && !p.d.getElementById("oDone"), "8b with a line, Review stands and Done does not");
    p.d.querySelector('#osheet [data-k="close"]').click(); await p.settle();
    /* the basket's lines are the sheet's */
    /* plan version 9: the size started is the basket's line, so it is taken out before the basket is built */
    for (const x of [...p.d.querySelectorAll("#pPrices [data-bkout]")]) x.click();
    await K.basketAdd(p, "salt", 1); await K.basketAdd(p, "oil", 3);
    await K.toSheet(p); const bk = p.d.querySelector('#osheet [data-k="back"]'); if (bk && !p.d.getElementById("oGo")) { bk.click(); await p.settle(); }
    ok(lines().length === 2 && lines().map(K.txt).join("|").includes("100") && lines().map(K.txt).join("|").includes("115"),
      "8b Review from the basket lists the basket's two lines: " + lines().map(K.txt));
    p.d.querySelector('#osheet [data-k="close"]').click(); await p.settle();
    p.d.querySelector("#pPrices [data-bkout]").click(); await p.settle();
    p.d.querySelector("#pPrices [data-bkout]").click(); await p.settle();
    /* the way alone: nothing filled in, Done keeps the way */
    p.d.getElementById("pWayGo").click(); await p.settle();
    ok(!!sheet(p) && lines().length === 0 && /the units are chosen on Shop/.test(K.txt(sheet(p))),
      "8b the way's Change with an empty basket opens the sheet on the way alone, no line filled in for them (the size tapped before included)");
    ok(!p.d.getElementById("oGo") && !!p.d.getElementById("oDone"), "8b on the way alone there is no Review, and Done");
    p.d.querySelector('#osheet [data-k="mode:0"]').click(); await p.settle();
    p.d.getElementById("oDone").click(); await p.settle();
    ok(!sheet(p) && /Collecting/.test(K.txt(p.d.getElementById("pWay"))), "8b Done closes the sheet and the way chosen stands on Order: " + K.txt(p.d.getElementById("pWay")));
    p.d.querySelector('#tabs button[data-t="home"]').click(); await p.settle();
    p.d.querySelector('#pHome [data-start="other"]').click(); await p.settle();
    ok(shown(p) && /Collecting/.test(said()), "8a and the way chosen is kept, and said, when Something else lands there again: " + said());
  } finally { pages.forEach((x) => x.close()); }
}
