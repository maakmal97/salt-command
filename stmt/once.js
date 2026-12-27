/* stmt/once.js, THE WAY BACK: a link, a code or a challenge is spent, and a wrong try counted, in KV, as before 27 Dec 2026. BEST EFFORT, as it was then: KV
 * has no lock, so two uses at the very same instant can both get in and wrong tries sent at once can be counted as one. The object that decided it
 * (stmt/signins.js) stays bound and is asked nothing, since Cloudflare refuses a deploy without a class it holds. */

/** Thrown to say try again: the change-over, and nothing else here */
export class SignInsOff extends Error {}
const TRY_S = 900;

/** The record was read unspent, and that is all KV can say, so it is this caller's. The copies that mark it spent go beside the open's writes, best effort. */
export function spendOnce(env, id, later, copies = []) {
  for (const w of copies) later.push((async () => { try { await w(); } catch (e) { /* each expires on its own */ } })());
  return Promise.resolve(true);
}
/** Ended by Sign out or Log out: KV's own delete is all there is */
export const spendUnused = async () => {};

/** THE CHANGE-OVER. What a version mints names the road it is spent on, `road`, here this one. A link, a code or a challenge that names another, or none, was
 *  minted by a version that spent it another way, and KV may not show for a minute that it has been. So one of those is asked to wait: for two minutes from
 *  this version's own making, and a challenge for the whole five it lives, it throws SignInsOff, which spends nothing, and the page says to try again in a
 *  minute. After that it opens, once, like any other. This is the way back (docs/STATEMENTS.md): the road is KV's again. */
export const ROAD = "kv";
export const CHANGE_MS = 2 * 60 * 1000;
export function changedOver(env, rec, ms = CHANGE_MS) {
  if (rec.road !== ROAD && Date.now() - Date.parse((env.VERSION && env.VERSION.timestamp) || 0) < ms) throw new SignInsOff("minted on another road, and this version is new");
}

/** Waits for a list that may still grow while it is waited for */
export async function settled(later) { for (let i = 0; i < later.length; i++) await later[i]; }

/** A try, begun: its counts read, and one more written where it was wrong. `ids` is [[id, max]], each id the KV key of its count. */
export async function beginTry(env, who, ids) {
  const n = Object.fromEntries(await Promise.all(ids.map(async ([id]) => [id, parseInt(await env.STMT.get(id) || "0", 10) || 0])));
  return { ok: ids.map(([id, max]) => n[id] < max), settle: async ({ miss = [], forget = [] } = {}) => {
    await Promise.all(miss.map(async (id) => { n[id] += 1; try { await env.STMT.put(id, String(n[id]), { expirationTtl: TRY_S, metadata: { n: n[id] } }); } catch (e) { /* the next miss counts */ } })
      .concat(forget.filter((id) => n[id]).map((id) => env.STMT.delete(id))));
    return n;
  } };
}

/** The rest of a request with its try under way (`begun`, a beginTry), `go(begun, settle)`: whatever it answers or throws, the try is settled before it leaves,
 *  once. A road that knows how it went says so itself, at once (`settle({ miss, forget })`), and waits for it where the answer would tell; the rest is let go. */
export async function withTry(begun, go) {
  let done = null;
  const settle = (what = {}) => (done = done || begun.then((t) => t.settle(what)));
  begun.catch(() => { /* it is met where it is waited for */ });
  try { return await go(begun, settle); } finally { try { await settle(); } catch (e) { /* one never settled is a wrong try in a minute, and lapses in fifteen */ } }
}
