/* test/salt-rule-legacy.mjs: salt's rule as it stood until 28 Nov 2026 (16eb1a76), his four points as multiples of the COGS Floor and the
   one Ceiling curve on the supplier's price to 100 units, with no median or low curve. The engine still prices any rule of that shape, so the
   sections that prove the multiples, the single-curve band, the market move and the % laws run on it; the live rule's three curves (his
   decision of 28 Nov 2026) are proved by test/salt-curves.mjs. */
import RULES from "../engine/rules.mjs";

const SIZES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6.25, 12.5, 25, 50, 100];
export const LEGACY_SALT = Object.assign({}, RULES.TIER_RULE.salt, {
  band: { ceiling: { supplier: { units: 12.5, total: 700 }, per: 56, rates: [[0.5, 200], [12.5, 100], [100, 83.93]] } },
  points: [[0.5, 3], [1, 2.4], [6.25, 2.004], [12.5, 1.596]],
  rungs: SIZES.slice(),
  grid: { min: 0.5, step: 0.25, max: 100, only: SIZES.slice() }
});
/* the whole rules module with salt's rule swapped for the legacy one, for a section that hands the snapshot engine its rules */
export const withLegacySalt = (R) => Object.assign({}, R, { TIER_RULE: Object.assign({}, R.TIER_RULE, { salt: LEGACY_SALT }),
  PRICE_ENGINE: Object.assign({}, R.PRICE_ENGINE, { sizesBy: Object.assign({}, R.PRICE_ENGINE.sizesBy, { salt: SIZES.slice() }) }) });
