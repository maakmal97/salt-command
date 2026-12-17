/* stmt/kvbulk.js: MANY KEYS IN ONE READ. Lifted out of stmt/refs.js on 17 Dec 2026, when the guest and join links were removed (his word:
 * "Remove all links function. That is removed completely"); Salt Admin's sheet still reads every account's keys through it.
 *
 * NO IMPORT but a sibling; the suite holds every file under stmt/ to that rule.
 */

/** Many keys in KV's bulk form, get(keys[]), which takes at most 100 keys a call and answers a Map with null
 *  for a missing key: so the keys go in chunks of 100, all at once. Salt Admin's sheet reads every account's
 *  keys through it (2.5). */
const BULK_KEYS = 100;
export async function getMany(env, keys) {
  const chunks = [];
  for (let i = 0; i < keys.length; i += BULK_KEYS) chunks.push(keys.slice(i, i + BULK_KEYS));
  const out = new Map();
  for (const got of await Promise.all(chunks.map((c) => env.STMT.get(c, "json")))) for (const [k, v] of got) out.set(k, v);
  return out;
}
