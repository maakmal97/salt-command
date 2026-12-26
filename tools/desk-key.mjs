#!/usr/bin/env node
/* tools/desk-key.mjs: THE KEY THE DESK AND THE COUNTER SHARE, REPLACED WITH NOTHING REFUSED MEANWHILE (stmt/wire.js).
 *
 * STMT_DESK_KEY is one value on two Workers that are changed one at a time, so putting a new one on each would have each refuse the other in
 * between. Each takes a second slot, STMT_DESK_KEY_NEXT, and sends it once STMT_DESK_SEND says next. In order, the Desk then the Counter each time:
 *   1  a new key in the second slot of both       both take either, both still send the old one
 *   2  STMT_DESK_SEND on both                      both send the second slot
 *   3  another new key in the first slot of both   THE OLD KEY IS GONE; both still send the second
 *   4  STMT_DESK_SEND taken off both               both send the first slot, new
 *   5  the second slot taken off both              one key each, as before
 * A secret set is live everywhere in seconds and in the Book's object once it restarts, so each step waits WAIT_MS for the last to be.
 * STOPPED PART WAY, RUN IT AGAIN, as often as it takes: it reads which secrets each Worker names and goes on from any of those states to the same end.
 * ONE RUN AT A TIME, in a quiet hour and with no Actions run in flight: each secret set is a new deployment, so open pages' live sockets drop and come
 * back within seconds. AFTER A ROLLBACK of either Worker past a replacement, run it once more: a version keeps the secrets it was made with.
 * No value is printed, written to a file or put on a command line: each is made here and goes to wrangler on its standard input.
 *
 *   node tools/desk-key.mjs              what each Worker holds, by name
 *   node tools/desk-key.mjs --replace    the five steps, then a proof: the Counter takes the new key and refuses another */
import "./cloudflare.mjs";
import { againIfLapsed, secretNames, wranglerSaid } from "./cloudflare.mjs";
import { siteBaseUrl } from "./make_statements.mjs";
import { DESK_KEY } from "../stmt/wire.js";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const FIRST = "STMT_DESK_KEY", NEXT = "STMT_DESK_KEY_NEXT", SEND = "STMT_DESK_SEND", WAIT_MS = 90000;
export const SIDES = [{ who: "the Desk", cfg: [] }, { who: "the Counter", cfg: ["-c", "wrangler.stmt.jsonc"] }];

/* wrangler, with a value on its standard input or none */
function wrangler(args, input) {
  const r = againIfLapsed(() => spawnSync("npx", ["wrangler", ...args], { cwd: REPO, shell: process.platform === "win32", encoding: "utf8", input: input === undefined ? "" : input }));
  return { code: r.status === null ? 1 : r.status, said: r.status === 0 ? "" : wranglerSaid(r) };
}
const listed = (side) => secretNames(() => spawnSync("npx", ["wrangler", "secret", "list", ...side.cfg], { cwd: REPO, shell: process.platform === "win32", encoding: "utf8" }));
/** the names of the three secrets a side holds, or {error} */
export function held(side, list = listed) {
  try { const names = list(side); return { names: [FIRST, NEXT, SEND].filter((n) => names.includes(n)) }; }
  catch (e) { return { error: side.who + "'s secrets did not list: " + e.message }; }
}

/** The five steps: {ok, said}. `run` is a command, `list` a side's names, `mint` makes a value, `sleep` waits, `prove(key)` answers what the Counter says to a key (an http status). */
export async function replace({ run = wrangler, list = listed, mint = () => randomBytes(32).toString("hex"), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), say = console.log, prove } = {}) {
  const now = SIDES.map((s) => held(s, list)), bad = now.find((h) => h.error);
  if (bad) return { ok: false, said: bad.error };
  const has = (n) => now.map((h) => h.names.includes(n));
  if (!has(FIRST).every(Boolean)) return { ok: false, said: "a Worker holds no " + FIRST + ": tools/stmt-setup.mjs sets the first" };
  if (has(SEND).some(Boolean) && !has(NEXT).every(Boolean)) return { ok: false, said: "a Worker sends the second slot and not both hold one: no step of this tool leaves that, so nothing is touched" };
  const each = async (what, args, value) => {
    for (const s of SIDES) {
      const r = run(["secret", ...args, ...s.cfg], value);
      if (r.code !== 0) return s.who + " did not take " + what + " (" + r.said + "). Run it again: it goes on from here";
    }
    say("  ok    " + what + ", on both");
    await sleep(WAIT_MS);
    return "";
  };
  const last = mint();
  const steps = [
    /* written again unless a Worker sends it: two slots left by two stopped runs need not hold one key, and with none sending it, it is free to change */
    ...(has(SEND).some(Boolean) ? [] : [["a new key in the second slot", ["put", NEXT], mint()]]),
    ["the second slot sent", ["put", SEND], "next"],
    ["another new key in the first slot, so the old one is gone", ["put", FIRST], last],
    ["the first slot sent", ["delete", SEND]],
    ["the second slot taken off", ["delete", NEXT]],
  ];
  for (const [what, args, value] of steps) { const fault = await each(what, args, value); if (fault) return { ok: false, said: fault }; }
  const end = SIDES.map((s) => held(s, list));
  if (end.some((h) => h.error || h.names.join() !== FIRST)) return { ok: false, said: "the steps ran and a Worker does not read as holding the one key: " + end.map((h, i) => SIDES[i].who + " " + (h.error || h.names.join(" "))).join("; ") };
  const yes = await prove(last), no = await prove(mint());
  return yes === 200 && no === 401 ? { ok: true, said: "replaced: the Counter takes the new key and refuses another" } : { ok: false, said: "replaced, and the Counter answered the new key " + yes + " and another " + no + ", not 200 and 401" };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv.includes("--replace")) {
    for (const s of SIDES) { const h = held(s); console.log("  " + s.who + ": " + (h.error || h.names.join(", "))); }
    process.exit(0);
  }
  /* a read, keyed and changing nothing: the notice as it stands */
  const prove = async (key) => (await fetch(siteBaseUrl().replace(/\/+$/, "") + "/desk/bulletin", { headers: { [DESK_KEY]: key }, signal: AbortSignal.timeout(20000) })).status;
  const r = await replace({ prove });
  (r.ok ? console.log : console.error)("  " + (r.ok ? "ok    " : "FAIL  ") + r.said);
  process.exit(r.ok ? 0 : 1);
}
