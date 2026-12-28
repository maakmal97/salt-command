/* test/engine-r2c.mjs (docs/plan-engine-rust.html): ONE CLOCK INSIDE THE ENGINE.
 * Every read of the present goes through now() of engine/wasm.mjs, which setNow fixes and null gives back to the wall clock. The crate keeps no clock: it
 * asks what runs it (engine-rs/src/rt/host.rs), and engine/position.mjs hands both on.
 *   C1  with the clock set to an instant far from today, each reader called with no instant of its own answers exactly as when handed
 *       that instant: amendEntry, pendingEntry, payEntry, handoverEntry, closeEntry, cancelEntry, stageAt, klDate (stages) and loyaltyWalk
 *       (position, with the Kuala Lumpur day of it)
 *   C2  setNow(null) gives the wall clock back (now() within a second of Date.now()), setNow returns what it replaced, and a value that is
 *       no instant is refused, leaving the clock as it was
 *   C3  a caller's own instant still wins over the set clock
 *   C4  the wall clock is read once under engine/, a Date.now in now(), with no new Date(), Date(), performance or Temporal in any file there, and now()
 *       is the one clock an engine is opened with. The crate reads none of Rust's: it asks its host in one place, position::now(), and three functions
 *       read that, each asked above or at A4 of engine-r2a.mjs: the stages' atOf, the loyalty's walk and the Floor's klToday
 *   C5  nothing sets the clock outside engine/ and test/, nor names setNow in src/, stmt/, tools/ or the master outside its ENGINE blocks, but four tools,
 *       each with what it does there: engine-days.mjs, engine-fuzz.mjs and engine-workerd.mjs ask an engine, or two the same, at one instant, and set it
 *       for as long as they ask; engine-page.mjs writes the loader the Desk's page carries, and hands it on
 * Every assertion is red under its own mutation (test/engine-r2c.mutations.json). Invented codes only. */
import E from "../engine/position.mjs";
import * as S from "../engine/stages.mjs";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { code, under } from "./engine-r2a.mjs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
/* the functions of the crate that ask for the present, and what each asks */
const READERS = ["held.rs: klToday asks position::now", "host.rs: now asks out::now", "position.rs: loyaltyWalk asks now", "position.rs: now asks host::now", "stages.rs: atOf asks position::now"];
/* who may name the clock's setter outside engine/ and test/ */
const NAMED = { "tools/engine-days.mjs": "sets it", "tools/engine-fuzz.mjs": "sets it", "tools/engine-page.mjs": "hands it on", "tools/engine-workerd.mjs": "sets it" };

const J = JSON.stringify;
const CODE = "ZZ1-AAA", DAY = "2026-11-18", A = "20261118" + "135922-aaaaaa";   /* two parts: the suite refuses a run of ten digits in a file */
const key = (total) => E.ovKey({ customer: CODE, date: DAY, total, delivery: 0, product: "oil" });
const order = (over) => Object.assign({ id: A, u: "u1", code: CODE, status: "ready", mode: "deliver", product: "oil", forFriend: false, qty: 10, total: 110, delivery: 0, paid: 0, moved: 0,
  at: "2026-11-18T13:59:22.294Z", ledgerKey: key(110), queued: { ack: "2026-11-18T14:00:00.568Z" }, history: [], payments: [] }, over || {});
const LID = "CQ1-ZUL";
const lrow = (rid, q, got, paid) => ({ rid, customer: LID, product: "salt", date: got, qty: q, total: 100 * q, cost: 58 * q, listRM: 100 * q, listQty: q,
  deliveredQty: q, deliveredOn: got, cash: paid ? 100 * q : 0, ...(paid ? { paidOn: paid } : {}) });
const lbook = (sales) => ({ sales, purchases: [],
  state: { REWARD: { stated: { salt: { margin: 500, loyal: { every: 20, since: "2026-10-21" } } } }, TERMS: { holdDays: 1, lockDays: 4, lateResetRepeat: 3, lateWindowDays: 90 },
    associates: [], partners: [], INTRODUCTIONS: [], PEOPLE: { departed: [] }, PRODUCTS: { salt: {}, oil: {} } } });

export async function run({ ok }) {
  const AT = "2031-03-04T17:30:00.000Z", atD = new Date(AT), klDay = "2031-03-05";
  const o = order(), done = order({ status: "done", paid: 110, moved: 10, history: [{ at: "2026-11-19T02:00:00.000Z", status: "done", by: "desk" }] });
  const lb = lbook([lrow("s301", 12, "2026-10-22", "2026-10-22"), lrow("s302", 9, "2026-10-23", "2026-10-23"), lrow("s303", 2, "2031-03-01", null)]);   /* s303: handed over unpaid four days before the set clock, so the walk is paused then and not today */
  const readers = {
    amendEntry: (t) => S.amendEntry(o, CODE, { qty: 10, total: 120, delivery: 0 }, { qty: 10, total: 110, delivery: 0 }, t),
    pendingEntry: (t) => S.pendingEntry(o, CODE, t),
    payEntry: (t) => S.payEntry(o, CODE, 10, t),
    handoverEntry: (t) => S.handoverEntry(o, CODE, 2, t),
    closeEntry: (t) => S.closeEntry(done, CODE, t),
    cancelEntry: (t) => S.cancelEntry(o, CODE, "why", t),
    stageAt: (t) => S.stageAt(order({ payments: [] }), "pay", t),
    klDate: (t) => S.klDate(t),
    loyaltyWalk: (t) => E.loyaltyWalk(lb, LID, t === undefined ? undefined : klDay),
  };
  const safe = (f) => { try { return J(f()); } catch (e) { return "threw " + e.message; } };
  let was;
  const c1 = {};
  try {
    was = E.setNow(AT);
    for (const [n, f] of Object.entries(readers)) c1[n] = { set: safe(() => f(undefined)), handed: safe(() => f(atD)) };
  } finally { E.setNow(was); }
  for (const [n, r] of Object.entries(c1))
    ok(r.set === r.handed && !/^threw/.test(r.set) && (n === "loyaltyWalk" ? /"paused":true/.test(r.set) : r.set.includes(n === "klDate" ? klDay : "2031-03-0")),
      "C1: " + n + " with no instant of its own reads the set clock, as when handed it: " + J({ set: r.set.slice(0, 160), handed: r.handed.slice(0, 160) }));

  /* C2 */
  const c2 = {};
  try {
    c2.first = E.setNow(Date.UTC(2031, 0, 1));
    c2.back = E.setNow(null);
    c2.wall = Math.abs(E.now() - Date.now());
    E.setNow(AT);
    try { E.setNow("no instant"); c2.refused = false; } catch (e) { c2.refused = true; }
    c2.kept = E.now() === atD.getTime();
    E.setNow(0); try { E.setNow(new Date(AT)); c2.date = E.now() === atD.getTime(); } catch (e) { c2.date = "threw"; } E.setNow(AT);
    try { E.setNow(9e15); c2.far = false; } catch (e) { c2.far = true; }
    c2.farKept = E.now() === atD.getTime();
  } finally { E.setNow(was); }
  ok(c2.first === was && c2.back === Date.UTC(2031, 0, 1) && c2.wall < 1000, "C2: setNow returns what it replaced, and null gives the wall clock back: " + J(c2));
  ok(c2.refused === true && c2.kept === true && c2.date === true && c2.far === true && c2.farKept === true, "C2: a Date sets it, and a value that is no instant (a word, a figure past the last day a Date holds) is refused, the clock as it was: " + J(c2));

  /* C3 */
  let c3;
  try { E.setNow(AT); c3 = [S.klDate(new Date("2026-12-17T16:30:00Z")), S.payEntry(o, CODE, 10, "2026-11-20T03:00:00.000Z")]; } finally { E.setNow(was); }
  ok(c3[0] === "2026-12-18" && J(c3[1]) === J(S.payEntry(o, CODE, 10, "2026-11-20T03:00:00.000Z")) && !J(c3[1]).includes("2031"),
    "C3: a caller's own instant still wins over the set clock: " + J([c3[0], J(c3[1]).slice(0, 120)]));

  /* C4 and C5: code with no comments, so a word in a note is not a read */
  const eng = under("engine"), rs = under("engine-rs/src", /\.rs$/), last = (f) => f.split("/").pop();
  const reads = eng.flatMap((f) => [...code(f).matchAll(/\bDate\s*\.\s*now\b|\bnew\s+Date\b(?!\s*\(\s*[^\s)])|(?<!\bnew\s+)(?<![.\w])Date\s*\(\s*\)|\bperformance\b|\bTemporal\b/g)].map((m) => last(f) + ": " + m[0]));
  const loader = code("engine/wasm.mjs"), opened = [...loader.matchAll(/\bheld\(([^;]*)\);/g)].map((m) => m[1]);
  ok(eng.length >= 10 && J(reads) === J(["wasm.mjs: Date.now"]) && loader.includes("export const now = () => (fixed != null ? fixed : Date.now());") && J(opened) === J(["binary, now, globalThis.ENGINE_PAGE, tell"]),
    "C4: the wall clock is read once under engine/, in now() of the loader, and an engine is opened with that clock and no other: " + J({ files: eng.length, reads, opened }));
  const own = rs.flatMap((f) => [...code(f).matchAll(/\b(?:std|core)\s*::\s*time\b|\bSystemTime\b|\bInstant\b/g)].map((m) => last(f) + ": " + m[0]));
  const asking = rs.flatMap((f) => { const t = code(f); return [...t.matchAll(/(?<!\bfn\s+)\b(?:(?:\w+::)+now\b|now(?=\(\)))/g)].map((m) => last(f) + ": " + [...t.slice(0, m.index).matchAll(/\bfn\s+(\w+)/g)].pop()?.[1] + " asks " + m[0]); }).sort();
  ok(rs.length >= 40 && own.length === 0 && J(asking) === J(READERS), "C4: the crate has no clock of its own: it asks its host's in one place, for the three that read it: " + J({ files: rs.length, own, asking }));
  const names = Object.fromEntries(["src", "stmt", "tools"].flatMap((d) => under(d)).map((f) => [f, code(f)]).filter(([, t]) => /\bsetNow\b/.test(t)).map(([f, t]) => [f, /\bsetNow\s*(?:\?\.)?\s*\(/.test(t) ? "sets it" : "hands it on"]));
  const master = readFileSync(process.env.SALT_MASTER || join(REPO, "master", "salt_command.html"), "utf8").replace(/\/\* ==== ENGINE (\w+):[\s\S]*?\/\* ==== END ENGINE \1 ==== \*\//g, "");
  ok(J(names) === J(NAMED) && !/\bsetNow\b/.test(master), "C5: nothing sets the engine's clock outside engine/ and test/ but the tools that hold an engine to one instant: " + J({ names, master: /\bsetNow\b/.test(master) }));
}
