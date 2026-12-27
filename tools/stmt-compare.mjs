#!/usr/bin/env node
/* tools/stmt-compare.mjs: THE TWO ROADS OF A LIVE STATEMENT, COMPARED (docs/plan-statement-on-read.md). Run by the chain after each publish.
 *
 * It asks the Desk for every account's statement as it would build and seal it at one moment (GET /book/statements, the Access token and the
 * Book's key), opens each with the account's own key, worked out from STMT_KEY as the publish works it out, and builds the same document here
 * from this checkout's ledger/book.json for the same moment. They are the same text or the account is named.
 * WHAT THIS PROVES is everything but the rules, which are one module on both sides: the Book's shape against git's, Cloudflare's runtime
 * against Node's, the username map, the keys and the seal. The rules are held to the engine's own accountStanding here too.
 * WHEN THE TWO BOOKS ARE NOT OF ONE REVISION nothing is compared, and it says so: a tap between the export and this ask is not a difference.
 * THE DESK'S MAP CAN BE A MINUTE OLD (KV at that edge) just after an account is made or a code renamed, so such a round is asked once more after
 * LAG_MS. An account the map still does not hold, or whose code has moved since it, is on the old road: no difference, and no pass either.
 * A CHECK THAT CANNOT BE MADE IS NOT A PASS. While the road is cloud, BLIND_RUNS runs in a row that could not ask (a key, the token, a fault, a map
 * behind), or a day with none compared for whatever reason, is red, wakes him and puts every customer back, as a difference does.
 * A DIFFERENCE, a statement that does not open or an account refused that should not be makes the step red and wakes him, and on the cloud
 * road it takes every customer BACK TO THE OLD ROAD by itself, before anyone reads the log. The tally starts again from nought.
 * The log says counts, codes and words, never a figure or a username.
 *
 *   node tools/stmt-compare.mjs     STMT_KEY, SALT_BOOK_KEY, SALT_BOOK_REV, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, PUSH_KEY */
import { wrangler as runWrangler } from "./cloudflare.mjs";
import { bookKeyHeaders, fetchRetry, faultText, serviceToken } from "./worker-http.mjs";
import { contentKey, sealPair } from "./stmt-crypto.mjs";
import STMT_SEAL from "../engine/stmt-seal.mjs";
import POSITION_ENGINE from "../engine/position.mjs";
import { usersMap, adminsOf, PUSH_URL } from "./stmt-publish.mjs";
import { TEST_USERS } from "../stmt/testfix.js";
import { keepTally, readRoad, readTally, setRoad } from "./stmt-road.mjs";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const wrangler = (args) => runWrangler(args, { quiet: true });
export const LAG_MS = 65000, BLIND_RUNS = 3, BLIND_MS = 24 * 3600000;
const STRANGER = "answered for an account this checkout does not name";

/** One round over the Desk's answer `a`: {n, equal, none, refused, behind, bad: [{code, why}]}. `book`, `users`, `admins` and `made` (the usernames with a record) are this checkout's, `M` the tool's statement rules over that book. */
export async function compareAll({ a, book, users, admins = {}, made, key, now, M }) {
  const out = { n: 0, equal: 0, none: 0, refused: 0, behind: [], bad: [] }, day = M.klToday(now), on = new Set(book.roster || []);
  const named = Object.keys(users).filter((u) => !TEST_USERS.includes(u));
  for (const u of Object.keys(a.accounts)) if (!named.includes(u)) out.bad.push({ code: "?", why: STRANGER });
  for (const u of named) {
    const code = users[u], got = a.accounts[u], bad = (why) => out.bad.push({ code, why });
    if (!got && !made.has(u)) continue;   /* a code registered with no spare account free: nobody can sign in to it yet */
    out.n++;
    if (!got || got.refuse === "moved") { out.behind.push(code); continue; }
    if (admins[code] || !on.has(code)) { if (got.refuse === "not on the roster") out.refused++; else bad("sealed for a code the roster does not hold"); continue; }
    if (got.refuse) { bad("refused: " + String(got.refuse).slice(0, 40)); continue; }
    const doc = M.liveStatement(code, now, u), want = doc ? JSON.stringify(Object.assign({}, doc, { buildId: a.id })) : null;
    const t = M.partyTotals(code, day), e = POSITION_ENGINE.accountStanding(book.sales, code, day);
    if (Math.abs(t.owed - e.owed) > 0.005 || Math.abs(t.toGet - e.toGet) > 0.0001 || Math.abs(t.pend - e.pend) > 0.005) { bad("the statement and the engine's standing differ"); continue; }
    if (got.none) { if (want === null) { out.none++; out.equal++; } else bad("none, and a statement here"); continue; }
    if (want === null) { bad("a statement, and none here"); continue; }
    const pair = sealPair(await contentKey(key, u));
    let text = null;
    try { text = got.live.kid === await STMT_SEAL.kidOf(pair.pub) && got.live.buildId === a.id && got.live.day === day ? await STMT_SEAL.open(pair.priv, got.live) : null; } catch (x) { text = null; }
    if (text === null) bad("does not open with the account's key"); else if (text !== want) bad("differs"); else out.equal++;
  }
  return out;
}

/** The tally after a round: `moves`, the revisions of the Book compared one after another with no difference, and `runs`, the rounds. The same
 *  revision again, or a run on kv, is a run and no move. A difference starts it again and keeps what it was. */
export function tallyAfter(was, r, a, now) {
  const at = now.toISOString(), t = was && !was.error && Number.isInteger(was.moves) ? was : { since: at, moves: 0, runs: 0 };
  if (r.bad.length) return { ...(t.go ? { go: t.go } : {}), since: at, moves: 0, runs: 0, broke: { at, rev: a.rev, codes: r.bad.slice(0, 20) } };
  const { blind, ...kept } = t;
  return { ...kept, moves: t.moves + (a.road === "kv" || (t.last && t.last.rev === a.rev) ? 0 : 1), runs: t.runs + 1,
    last: { at, rev: a.rev, n: r.n, equal: r.equal, none: r.none, refused: r.refused, open: a.open, ms: a.ms, road: a.road } };
}

/** the usernames with a record in the newest issue, the ones the publish makes a key for */
export function madeOf(root) {
  const d = readdirSync(root).filter((x) => /^\d{4}-\d{2}$/.test(x) && existsSync(join(root, x, "_kv"))).sort().pop();
  return new Set(d ? readdirSync(join(root, d, "_kv")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)) : []);
}
/** The tally after a run that compared nothing: `blind`, since when and how many of them were faults (a Book that moved meanwhile is none). */
export function blindAfter(was, fault, now) {
  const t = was && !was.error && Number.isInteger(was.moves) ? was : { since: now.toISOString(), moves: 0, runs: 0 }, b = t.blind || { since: (t.last && t.last.at) || now.toISOString(), faults: 0 };
  return { ...t, blind: { since: b.since, faults: b.faults + (fault ? 1 : 0) } };
}
export const tooBlind = (t, now) => !!t.blind && (t.blind.faults >= BLIND_RUNS || now.getTime() - Date.parse(t.blind.since) > BLIND_MS);

/** The whole step: {code, lines}. Everything it reaches is handed in, for the suite. */
export async function compareRound({ env = process.env, root = join(REPO, "statements"), base = "https://rhecyfkwwn3j.qyts8mh72kyg.workers.dev", clock = () => new Date(),
  fetchImpl = fetch, run = wrangler, bookFile = env.SALT_BOOK || join(REPO, "ledger", "book.json"), statements = () => import("./make_statements.mjs"), tries = 3, wait = 2000,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const lines = [], say = (s) => { lines.push(s); }, key = String(env.STMT_KEY || "").trim();
  const wake = async () => {
    if (!env.PUSH_KEY) return;
    try {
      const p = await fetchImpl(PUSH_URL, { method: "POST", headers: { "X-Push-Key": env.PUSH_KEY, "content-type": "application/json", ...serviceToken(env) }, body: JSON.stringify({ tag: "stmt" }), signal: AbortSignal.timeout(15000) });
      say("push/send stmt -> " + p.status);
    } catch (e) { say("::warning::the wake did not go"); }
  };
  const stepBack = async () => {
    const back = setRoad("kv", "", run);
    say(back.error ? "::error::and the old road could not be put back: " + back.error : "every customer is back on the old road, read back");
    await wake();
  };
  /* nothing was compared: said, counted, and while customers are on the new road red, and back, once nobody has been able to watch it for long enough.
     A tally that does not read cannot count, so it is never written over and stands for long enough */
  const blind = async (why, fault) => {
    const now = clock(), was = readTally(run), lost = !!(was && was.error), t = lost ? was : blindAfter(was, fault, now), road = readRoad(run);
    say((fault ? "::warning::" : "") + "the statements were not compared: " + why);
    if (lost) say("::warning::" + was.error); else if (!keepTally(t, run)) say("::warning::the comparison's tally was not kept");
    const on = road.mode === "cloud" || (!!road.error && (lost || (!!t.last && t.last.road === "cloud")));   /* a flag that does not read is not the old road */
    if (!on || !(lost ? fault : tooBlind(t, now))) return { code: 0, lines };
    say("::error::customers are on the new road and nothing has compared it " + (lost ? "that can be counted" : "since " + t.blind.since + " (" + t.blind.faults + " fault(s))"));
    await stepBack();
    return { code: 1, lines };
  };
  if (!key || !env.SALT_BOOK_KEY) return blind("STMT_KEY or SALT_BOOK_KEY is not set", true);
  const M = await statements(), book = JSON.parse(readFileSync(bookFile, "utf8"));
  let a, c, now;
  for (let again = false; ; again = true) {
    now = clock();
    const r = await fetchRetry(base.replace(/\/+$/, "") + "/book/statements?at=" + encodeURIComponent(now.toISOString()), { headers: bookKeyHeaders(env) }, { tries, wait, fetchImpl });
    a = r.json;
    if (r.status !== 200 || !a || a.ok !== true || !a.accounts || !Number.isInteger(a.rev)) return blind(faultText(r), true);
    if (String(a.rev) !== String(env.SALT_BOOK_REV || "")) return blind("the Book is at revision " + a.rev + " and this run's export is of " + (env.SALT_BOOK_REV || "none"), false);
    c = await compareAll({ a, book, users: usersMap(root), admins: adminsOf(root), made: madeOf(root), key, now, M });
    if (again || !(c.bad.length || c.behind.length) || !c.bad.every((x) => x.why === STRANGER)) break;
    say("the Desk's map of the accounts is not this publish's yet (" + (c.bad.length + c.behind.length) + " account(s)); asking once more in " + Math.round(LAG_MS / 1000) + " s");
    await sleep(LAG_MS);
  }
  if (!c.bad.length && c.behind.length) return blind("the Desk's map of the accounts is behind for " + c.behind.length + " account(s), " + c.behind.slice(0, 5).join(", "), true);
  const was = readTally(run), t = tallyAfter(was, c, a, now), lost = !!(was && was.error) && !c.bad.length;
  if (lost) say("::warning::" + was.error + ", so this run is not counted");   /* never written over: a difference alone starts it again */
  else if (!keepTally(t, run)) say("::warning::the comparison's tally was not kept");
  say("compared " + c.n + " accounts at revision " + a.rev + ": " + c.equal + " the same (" + c.none + " with no statement yet), " + c.refused + " refused as they should be, " + c.bad.length + " wrong; the Desk took " + a.ms + " ms; the road is " + a.road
    + (lost ? "" : "; " + t.moves + " move(s) of the Book in a row"));
  if (!c.bad.length) return { code: 0, lines, compared: c };
  say("::error::the two roads of a live statement differ: " + c.bad.slice(0, 20).map((x) => x.code + " (" + x.why + ")").join(", "));
  if (a.road === "cloud") await stepBack(); else await wake();
  return { code: 1, lines, compared: c };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await compareRound();
  for (const l of r.lines) console.log(l);
  process.exit(r.code);
}
