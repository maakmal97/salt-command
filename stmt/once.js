/* stmt/once.js: ASKING WHOSE A LINK, A CODE OR A CHALLENGE IS, AND HOW MANY TRIES WERE WRONG. The answer is stmt/signins.js's, one at a time; what it
 * decides, and what happens where it cannot be reached, is said there. */

/** Thrown when the place that decides did not answer: the door says to try again, and nobody is let in */
export class SignInsOff extends Error {}
const ASK_MS = 2500, BACK_MS = 1000;
const share = (s, of) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % of; };
const nameOf = { take: (id) => "spent:" + share(id, 16), tries: (who) => "tries:" + share(who, 32), site: "tries:site" };

async function ask(env, name, op, body, times = 2, ms = ASK_MS) {
  let why = "not bound";
  for (let left = env.SIGNINS ? times : 0; left > 0; left--) {
    let timer = 0;
    try {
      const stub = env.SIGNINS.get(env.SIGNINS.idFromName(name), { locationHint: "apac-se" });
      const answer = stub.fetch("https://signins/" + op, { method: "POST", body: JSON.stringify(body) }).then((r) => { if (!r.ok) throw new Error("status " + r.status); return r.json(); });
      return await Promise.race([answer, new Promise((_, no) => { timer = setTimeout(() => no(new Error("no answer in " + ms + " ms")), ms); })]);
    } catch (e) {
      why = String((e && e.message) || e);
      /* asked once more, the same request by the same name, so what it did the first time is not done twice */
      if (e && e.overloaded) break;
    } finally { clearTimeout(timer); }
  }
  console.error("signins: " + op + " did not answer: " + why.slice(0, 120));
  throw new SignInsOff(why);
}

const newReq = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");

/** Is this ours to use? True for the first to ask and, for two minutes, for the page (`page`, its nonce) that was. Throws SignInsOff. */
async function takeOnce(env, id, page) {
  const req = newReq();
  try { return (await ask(env, nameOf.take(id), "take", { id, req, page })).ok === true; }
  catch (e) {
    /* it may have been taken by a request that never heard so: given back, best effort, since the customer is about to be told to try again */
    if (env.SIGNINS) try { await ask(env, nameOf.take(id), "untake", { id, req }, 1, BACK_MS); } catch (e2) { /* a link still opens for its own page */ }
    throw e;
  }
}
/** THE SPENDING OF A LINK, A CODE OR A CHALLENGE, under way at once, so a caller reads the account beside it, and NOTHING IS OPENED UNTIL IT ANSWERS
 *  TRUE. KV's own copies of it (`copies`, each a write that drops one) go once it has: they decide nothing here, but they are what a version without
 *  this object would go by (`changedOver`), so each is tried again after the second KV asks for between two writes to a key, and one that still will not
 *  go is said. The question and those writes are put in the caller's list, `later`, which it waits for before it answers anybody. */
export function spendOnce(env, id, later, copies = [], page = null) {
  const drop = async (w) => { try { await w(); } catch (e) { await new Promise((r) => setTimeout(r, 1100)); try { await w(); } catch (e2) { console.error("signins: a spent copy was not dropped"); } } };
  const mine = takeOnce(env, id, page).then((yes) => { if (yes) for (const w of copies) later.push(drop(w)); return yes; });
  later.push(mine.catch(() => { /* it is the caller's wait that fails */ }));
  return mine;
}

/** Ended by Sign out or Log out, before anybody used it: spent, so a copy of KV that lags opens nothing. Best effort, beside KV's own delete. */
export const spendUnused = async (env, id) => { try { await ask(env, nameOf.take(id), "take", { id, req: newReq(), page: null }, 1); } catch (e) { /* KV's delete stands alone, as it did */ } };

/** THE CHANGE-OVER. What a version mints names the road it is spent on, `road`, here this one. A link, a code or a challenge that names another, or none, was
 *  minted by a version that spent it another way, and KV may not show for a minute that it has been. So one of those is asked to wait: for two minutes from
 *  this version's own making, and a challenge for the whole five it lives, it throws SignInsOff, which spends nothing, and the page says to try again in a
 *  minute. After that it opens, once, like any other. The way back (docs/STATEMENTS.md) is this file on KV under a road of its own, and waits the same. */
export const ROAD = "one";
export const CHANGE_MS = 2 * 60 * 1000;
export function changedOver(env, rec, ms = CHANGE_MS) {
  if (rec.road !== ROAD && Date.now() - Date.parse((env.VERSION && env.VERSION.timestamp) || 0) < ms) throw new SignInsOff("minted on another road, and this version is new");
}

/** Waits for a list that may still grow while it is waited for */
export async function settled(later) { for (let i = 0; i < later.length; i++) await later[i]; }

/** A try, begun. `ids` is [[id, max]] and `who` whose object is asked (an address), or null for the site-wide count. Answers { ok: [], settle({ miss, forget }) }, and settle
 *  answers the counts of what it was told was wrong. */
export async function beginTry(env, who, ids) {
  const name = who == null ? nameOf.site : nameOf.tries(who), req = newReq();
  let out;
  try { out = await ask(env, name, "hold", { req, ids: ids.map(([id, max]) => ({ id, max })) }); }
  catch (e) {
    /* our own slowness is nobody's wrong try: what was held unheard is let go, best effort, as a link taken unheard is given back */
    if (env.SIGNINS) try { await ask(env, name, "settle", { req, gone: true }, 1, BACK_MS); } catch (e2) { /* it counts as one, and lapses in fifteen minutes */ }
    throw e;
  }
  const ok = out.ids.map((x) => x.ok === true);
  /* one held against nothing (an address already at its limit) has nothing to settle, so it asks no more */
  return { ok, settle: async (what = {}) => (ok.some(Boolean) ? (await ask(env, name, "settle", Object.assign({ req }, what))).n : {}) };
}

/** The rest of a request with its try under way (`begun`, a beginTry), `go(begun, settle)`: whatever it answers or throws, the try is settled before it leaves,
 *  once. A road that knows how it went says so itself, at once (`settle({ miss, forget })`), and waits for it where the answer would tell; the rest is let go. */
export async function withTry(begun, go) {
  let done = null;
  const settle = (what = {}) => (done = done || begun.then((t) => t.settle(what)));
  begun.catch(() => { /* it is met where it is waited for */ });
  try { return await go(begun, settle); } finally { try { await settle(); } catch (e) { /* one never settled is a wrong try in a minute, and lapses in fifteen */ } }
}
