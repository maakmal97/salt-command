/* test/partner-friend-list.mjs: his decision of 05 Dec 2026, A PARTNER'S ORDER FOR A FRIEND BOOKS AT THE MIDDLE PRICE: on salt (a drift book) the day's
   Median, on a stated board (oil, candy, rice, gas) the board's stated price, which is the engine's quoteAt at nought on every book. The Counter prices
   nothing itself, so a partner's sealed price list carries it: tools/pricelist.mjs priceList adds `friend: {sizes, grid}` to each of a partner's
   products, over the entry's own sizes, and priceDigest stamps it as a fourth element of the product's figures, only where there is one.
   1. A partner's friend block is quoteAt(q, C, P, 0) at each size of the entry and its grid is quoteGrid(C, P, 0), on every book the list prices
      (read off the engine on the run's own book: a hard figure would go stale at the next lot or the next board, and the run is on the frozen book).
   2. It is what a non-partner at nought sees: the Median (medianAt) on salt and the board's own price on every stated board.
   3. A non-partner's list has no `friend` anywhere, and its digest is the HMAC over the old three-element figures, computed apart here.
   4. A partner's digest moves when one friend figure, or the friend grid, moves.
   5. priceSteps of a partner's list is the same with the friend blocks taken off.
   6. Only from the scheme's friend day (Opus's review): the master names one, the publish reads it off the same window, and with no day, or a day
      still to come, a partner's list carries no friend block and its stamp is the old one.
   Every code is read off the book and never printed. Mutations: test/partner-friend-list.mutations.json. */
import { createHmac } from "node:crypto";

export async function run({ ok }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const PL = await import("../tools/pricelist.mjs");
  const { readBook } = await import("../tools/book.mjs");
  const J = JSON.stringify;
  const { ledger, dom } = await readBook();
  const book = { PRODUCTS: ledger.PRODUCTS, PROD_ORDER: ledger.PROD_ORDER, sales: ledger.sales };
  const snap = ledger.PRICING, now = Date.now();
  const PE = (await import("../engine/position.mjs")).default, FD = PE.friendDay({ REWARD: ledger.REWARD });
  const partners = (snap.byProduct.salt && snap.byProduct.salt.partners) || [];
  const mine = partners[0];
  ok(partners.length > 0 && Object.keys(snap.byProduct).length >= 5, "the book names a partner and prices five books: " + partners.length + " partners, " + Object.keys(snap.byProduct).length + " books");

  /* 1. a partner's friend block is the engine at nought, figure for figure */
  const list = PL.priceList(mine, book, snap, now, null, FD);
  let n = 0, off = 0, offGrid = 0, missing = 0, qsOff = 0;
  for (const p of list.products) {
    const s = snap.byProduct[p.product], C = E.costStack(s.inputs.cost), P = s.inputs.policy;
    if (!p.friend) { missing++; continue; }
    if (J(p.friend.sizes.map((r) => r.q)) !== J(p.sizes.map((r) => r.q))) qsOff++;
    for (const r of p.friend.sizes) { n++; if (!(Math.abs(r.price - E.quoteAt(r.q, C, P, 0)) < 0.005)) off++; }
    const g = E.quoteGrid(C, P, 0);
    if (J(p.friend.grid || null) !== J(g || null)) offGrid++;
  }
  ok(list.products.length >= 5 && missing === 0 && qsOff === 0 && n > 20 && off === 0 && offGrid === 0,
    "a partner's friend block is quoteAt(q, C, P, 0) at each size of its entry and quoteGrid(C, P, 0) as its grid, on every book: " + J({ books: list.products.length, missing, qsOff, n, off, offGrid }));
  /* the middle price is no partner price: on salt it is over his schedule at the one-unit and the half-unit sizes */
  const salt = list.products.find((p) => p.product === "salt");
  ok(!!salt && !!salt.friend && salt.friend.sizes.length === salt.sizes.length && salt.friend.sizes.every((r, i) => r.price > salt.sizes[i].price),
    "on salt the friend price is the Median, over his own partner price at every size: " + J(salt && salt.friend && salt.friend.sizes.map((r, i) => [r.q, r.price, salt.sizes[i].price])));

  /* 2. and it is what a non-partner at nought sees: the day's Median on salt, the board's stated price on a stated board */
  let medOff = 0, boardOff = 0, nm = 0, nb = 0;
  for (const p of list.products) {
    const s = snap.byProduct[p.product], fixed = s.inputs.policy.tierRule && s.inputs.policy.tierRule.fixed;
    for (const r of p.friend.sizes) {
      if (p.product === "salt") { nm++; if (Math.abs(r.price - E.medianAt(snap, "salt", r.q)) > 0.005) medOff++; }
      /* 16 Dec 2026, the profit engine's Floor: or the Floor on the book's grid where his typed price sits under it (oil at 50 units on its fixed 20%) */
      else if (fixed) { nb++; const t = +fixed[String(r.q)], I = s.inputs, fl = E.floorTotal(r.q, E.costStack(I.cost), I.policy);
        if (Number.isFinite(t) && (t >= fl - 0.005 ? Math.abs(r.price - t) > 0.005 : !(r.price >= fl - 0.005 && r.price < fl + 10))) boardOff++; }
    }
  }
  ok(nm >= 5 && nb >= 10 && medOff === 0 && boardOff === 0,
    "a friend's price is the day's Median on salt and the board's stated price on oil, candy, rice and gas, or the Floor where it lifts one: " + J({ nm, medOff, nb, boardOff }));

  /* 3. a non-partner's list is untouched: no friend, and the digest is the old HMAC over the old three-element figures */
  const plain = Object.keys(snap.byProduct.salt.cards || {}).filter((c) => !partners.includes(c) && (snap.byProduct.salt.cards[c] || []).length);
  const other = plain[0], PLN = PL.priceList(other, book, snap, now, null, FD);
  const old = (l, key, u) => createHmac("sha256", String(key)).update("prices\n" + u + "\n" + J(l.products.map((p) => [p.product, p.sizes.map((r) => [r.q, r.price]),
    p.grid ? [p.grid.min, p.grid.step, p.grid.max, p.grid.p].concat(p.grid.multiples || p.grid.only ? [p.grid.multiples || null, p.grid.only || null] : []) : null]))).digest("hex");
  ok(!!other && PLN.products.length >= 5 && PLN.products.every((p) => !("friend" in p)) && !/"friend"/.test(J(PLN)) && PL.priceDigest(PLN, "k", "u1") === old(PLN, "k", "u1"),
    "a non-partner's list carries no friend block and its digest is the one over the old three-element figures: " + J({ other: !!other, products: PLN.products.length, friend: /"friend"/.test(J(PLN)) }));
  const gridless = { products: [{ product: "x", sizes: [{ q: 1, price: 9 }] }] };
  ok(PL.priceDigest(gridless, "k", "u1") === old(gridless, "k", "u1"), "a product with no grid and no friend block stamps as it always did");

  /* 4. a partner's digest moves with the friend block */
  const d0 = PL.priceDigest(list, "k", "u1"), copy = () => JSON.parse(J(list));
  const a = copy(); a.products[0].friend.sizes[0].price += 1;
  const b = copy(), gp = b.products.find((p) => p.friend && p.friend.grid); if (gp) gp.friend.grid.p[0] += 1;
  const c = copy(); c.at = "2000-01-01T00:00:00.000Z";
  ok(d0 === PL.priceDigest(copy(), "k", "u1") && d0 !== PL.priceDigest(a, "k", "u1") && !!gp && d0 !== PL.priceDigest(b, "k", "u1") && d0 === PL.priceDigest(c, "k", "u1")
    && d0 !== old(list, "k", "u1"),
    "a partner's digest moves when one friend price or one friend grid point moves, not with the clock, and is no longer the old one");

  /* 5. the steps in the clear are the same with the friend blocks taken off */
  const bare = copy(); for (const p of bare.products) delete p.friend;
  ok(J(PL.priceSteps(list)) === J(PL.priceSteps(bare)) && Object.keys(PL.priceSteps(list)).length >= 5,
    "priceSteps of a partner's list is the same with the friend blocks deleted: " + J(PL.priceSteps(list)));
  try { dom && dom.window && dom.window.close(); } catch (e) { /* the desk's window is closed where it can be */ }
  /* 6. only from the friend day */
  const none = PL.priceList(mine, book, snap, now, null, null), later = PL.priceList(mine, book, snap, now, null, "2999-01-01");
  const src = (await import("node:fs")).readFileSync(new URL("../tools/stmt-publish.mjs", import.meta.url), "utf8");
  const ms = (await import("node:fs")).readFileSync(new URL("../tools/make_statements.mjs", import.meta.url), "utf8");
  ok(typeof FD === "string" && /^\d{4}-\d{2}-\d{2}$/.test(FD) && !/"friend"/.test(J(none)) && !/"friend"/.test(J(later))
    && PL.priceDigest(none, "k", "u1") === old(none, "k", "u1") && /friendDay = POSITION_ENGINE\.friendDay\(\{ REWARD: rb\.ledger\.REWARD \}\)/.test(src)
    && /admins, \(opts && opts\.friendDay\) \|\| null\);/.test(src) && /issueUnread, friendDay, buildId/.test(src)
    && /priceList\(code, book, pricing, now, supply, friendDay\)/.test(ms) && /supply, admins, friendDay\) \{/.test(ms),
    "the master names the friend day and the publish reads it off its own window; with no day, or one still to come, a partner's list has no friend block and the old stamp: " + J({ FD }));
}
