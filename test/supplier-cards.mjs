/* test/supplier-cards.mjs: 17 Dec 2026 (his answer A, suppliers have Counter accounts). tierCustomers now cards every supplier, after
   every code test/fixtures/pricing-before-s1c.json holds. The three sections that hold the frozen book's snapshot to that fixture
   (S1c-i, S1c-ii, S1c-3) take those S codes out of each book's cards, lift and suggest first, and each asks that at least one was there. */
export function bareOfSuppliers(byProduct, want) {
  let dropped = 0;
  for (const p of Object.keys(byProduct || {})) for (const k of ["cards", "lift", "suggest"]) {
    const v = byProduct[p] && byProduct[p][k], had = (want[p] && want[p][k]) || {};
    if (!v || typeof v !== "object") continue;
    for (const code of Object.keys(v)) if (/^S[A-Z]\d/.test(code) && !(code in had)) { delete v[code]; dropped++; }
  }
  return dropped;
}
