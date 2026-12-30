/* test/admin-nonrev.mjs: UNITS OUT WITH NO SALE, FILED FROM SALT ADMIN (his pick "Yes, on Salt Admin", idea 3 of the plan for AA10-KUL).
 * Units that leave with no sale (own use, a sample or a gift, spillage or damage, a delivery that came in short) are sent from Salt Admin's Units out form, under
 * Stock by book, through the Counter's maker to the Desk, as the drafter's loss mode: one word, non-revenue, what it was in the note. The fold's date
 * gate decides what it does: after the book's latest count it draws the stated figure; on the count's day or before it, it explains what that count found short and
 * the figure stands. AA10-KUL keeps his rule and moves nothing: this is Salt Admin's form.
 * Each check is red under its own mutation (test/admin-nonrev.mutations.json). Every code, day and word is invented.
 *  A. the Desk's road (the real Counter bridge and Desk Worker on an in-memory D1, test/maker-trades.mjs world)
 *   U1  a Send from the owner queues one pending loss draft: the book, the day, the units, why nonrev, the note trimmed; a blank note is none; the entry is LOSS, non-revenue
 *   U2  another key, a day after today, a retired book, units of nought or less, a note over 300 characters or not words: each refused 400, nothing queued; no note is none
 *   U3  after the book's count, more units than it holds are refused with "Count the shelf instead"; on the count's day the same units are taken and the draft says they explain it
 *   U4  the same units under a new request moment, while the first waits, are refused 409 as queued; one differing in book, day, units or note is no twin; a retry is answered
 *   U5  with his own yes on, the reading is the loss row, its words and a digest, writing nothing; Send and book with it books it at once; a yes that moved is refused 409
 *   U6  a caller who is not the owner is 403 and reaches no Desk; the practice page answers not found and calls no Desk
 *  B. the page's keeping
 *   U7  the page keeps a Send for a retry only in its exact shape: five keys, an active book's word, a day, units over nought, a note of 300 characters or none
 *  C. the fold and its words
 *   U8  after the book's count the stated figure falls by the units; on the count's day or before it the row joins selfUseLog and the figure stands; a count earlier in the
 *       same batch is the count; a book never counted draws; oil's stated figure the same
 *   U9  the drafter: after the count it draws stock and the Floor's share is measured again; on or before it, it explains the count, and no on-hand flag is raised
 *  D. Salt Admin
 *   U10 Stock by book carries Units out, no sale, which opens the Units out form: its line, book, a day of today and no later, units, a note of 300, and the words that nothing takes it back here
 *   U11 Record units out sends exactly the moment, book, day, units and note, and says it waits under Approve; no day or no units, or a note over 300, sends nothing and says so
 *   U12 a note holding a name from the open vault sends nothing and says so, the name never said; with the vault shut a note sends nothing and asks for the vault
 *   U14 a refusal, 400 or 409 as queued, keeps nothing to retry and hides Discard, so the next Send goes as typed (run before U13, which leaves the form)
 *   U13 the Approve card for units out is titled Units out and reads Units, Date and Note, with no Kg and no stored word */
import { world } from "./maker-trades.mjs";
import { richOwnerPage, byAct, openForm, STOCK_ANSWER } from "./maker-act.mjs";
import { handleMaker } from "../stmt/maker.js";
import { draftRow } from "../src/drafter.js";
import { frozenBook } from "./frozen.mjs";
import E from "../engine/position.mjs";
import { readFileSync } from "node:fs";

const J = JSON.stringify;
const OWNER_ID = { email: (readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/const OWNER_EMAIL = "([^"]+)"/) || [])[1] };
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
/* a Kuala Lumpur day n days from today, as the Desk's gate reads it */
const day = (n) => new Date(Date.now() + 8 * 36e5 + n * 864e5).toISOString().slice(0, 10);
let tick = 0;
const stamp = () => new Date(Date.UTC(2026, 11, 20, 1, 0, 0) + 1000 * ++tick).toISOString();
const out = (patch = {}) => ({ at: stamp(), product: "salt", date: day(0), kg: 2, note: null, ...patch });
const call = async (wd, path, body, identity) => { const r = await wd.call(path, body, identity); return { status: r.status, body: await r.json() }; };
const losses = (wd) => wd.drafts().filter((d) => d.collection === "loss");
const state = (wd, key, value) => wd.sqlite.prepare("INSERT OR REPLACE INTO state(key,doc) VALUES (?,?)").run(key, J(value));

export async function run({ ok, pageWork }) {
  /* ---------------- A. the Desk's road ---------------- */
  {
    const wd = world();
    try {
      /* U1 */
      const u1 = await call(wd, "/all/maker/inputs/nonrev", out({ date: day(-1), kg: 1.5, note: "  a sample for a shop  " }));
      const u1b = await call(wd, "/all/maker/inputs/nonrev", out({ product: "oil", kg: 3, note: "   " }));
      const [a, b] = losses(wd);
      ok(u1.status === 200 && u1.body.status === "pending" && u1b.status === 200 && losses(wd).length === 2
        && J(a.row) === J({ date: day(-1), product: "salt", kg: 1.5, why: "nonrev", note: "a sample for a shop" }) && a.status === "pending"
        && J(b.row) === J({ date: day(0), product: "oil", kg: 3, why: "nonrev", note: null })
        && a.entry.type === "LOSS" && a.entry.party === "non-revenue" && a.entry.payload.mode === "loss" && a.entry.payload.why === "nonrev" && a.entry.total === 0,
      "U1 units out from Salt Admin queue one pending loss draft each: book, day, units, nonrev, the note trimmed and a blank one none, a LOSS entry for no one: " + J([u1, u1b, a && a.row, b && b.row, a && a.entry]));
      /* U2 */
      const n0 = losses(wd).length;
      const refusals = [];
      for (const [what, body] of [["another key", out({ why: "spillage" })], ["a day after today", out({ date: day(1) })], ["a retired book", out({ product: "gas" })],
        ["no units", out({ kg: 0 })], ["units under nought", out({ kg: -1 })], ["a note over 300", out({ note: "w".repeat(301) })], ["a note that is not words", out({ note: 7 })]]) {
        const r = await call(wd, "/all/maker/inputs/nonrev", body);
        refusals.push([what, r.status, r.body.error]);
      }
      const bare = out({ kg: 0.25 }); delete bare.note;
      const noNote = await call(wd, "/all/maker/inputs/nonrev", bare), nn = losses(wd).find((x) => x.row.kg === 0.25);
      ok(refusals.length === 7 && refusals.every((r) => r[1] === 400 && typeof r[2] === "string") && refusals[1][2] === "Units out are dated today or earlier."
        && refusals.filter((r, i) => i !== 0 && i !== 1).every((r) => r[2] === "Choose an active book, a real date, units over nought and a note of 300 characters or fewer.") && losses(wd).length === n0 + 1
        && noNote.status === 200 && !!nn && nn.row.note === null,
        "U2 another key, a later day, a retired book, units of nought or under, a long note and a note that is not words are each refused 400, nothing queued; a body with no note is none: " + J([refusals, noNote.status, nn && nn.row]));
      /* U3 */
      state(wd, "OPEN", { position: { salt: { onHand: 4 } } });
      state(wd, "COUNT_ON", { salt: day(-2) });
      const over = await call(wd, "/all/maker/inputs/nonrev", out({ date: day(-1), kg: 5 }));
      const counted = await call(wd, "/all/maker/inputs/nonrev", out({ date: day(-2), kg: 5 }));
      const inside = await call(wd, "/all/maker/inputs/nonrev", out({ date: day(-1), kg: 4 }));
      const c = losses(wd).find((x) => x.row.date === day(-2));
      ok(over.status === 400 && over.body.error === "That is more than the 4.00 units the book holds. Count the shelf instead." && counted.status === 200 && inside.status === 200
        && !!c && c.flags.some((f) => f.startsWith("Dated on or before the count of " + day(-2))) && !c.flags.some((f) => /Losing more than you hold/.test(f))
        && /explains units the count of/.test(c.reasoning),
        "U3 after the count more units than the book holds are refused, count the shelf instead; on the count's day the same units are taken and say they explain the count: "
        + J([over, counted.status, inside.status, c && c.flags, c && c.reasoning]));
      /* U4 */
      const first = out({ date: day(-1), kg: 0.5, note: "own use" });
      const one = await call(wd, "/all/maker/inputs/nonrev", first), n4 = losses(wd).length;
      const twin = await call(wd, "/all/maker/inputs/nonrev", { ...first, at: stamp() });
      const again = await call(wd, "/all/maker/inputs/nonrev", first);
      const others = [];
      for (const patch of [{ product: "oil" }, { date: day(-2) }, { kg: 0.75 }, { note: "a sample" }, { note: null }])
        others.push((await call(wd, "/all/maker/inputs/nonrev", { ...first, at: stamp(), ...patch })).status);
      ok(one.status === 200 && twin.status === 409 && twin.body.queuedTwin && twin.body.queuedTwin.at === first.at && /already queued/.test(twin.body.error)
        && again.status === 200 && J(others) === J([200, 200, 200, 200, 200]) && losses(wd).length === n4 + 5,
        "U4 the same units under a new moment are refused as queued, the same request retried is answered, and one differing in book, day, units or note is no twin: " + J([one.status, twin, again.status, others]));
      /* U6 */
      const c6 = wd.calls.length;
      const stranger = await call(wd, "/all/maker/inputs/nonrev", out(), { email: "someone@example.test" });
      const practice = await handleMaker(new Request("https://counter.test/all/test/maker/inputs/nonrev", { method: "POST", body: J(out()) }), {}, "/all/maker/inputs/nonrev", OWNER_ID, { test: true });
      ok(stranger.status === 403 && wd.calls.length === c6 && (practice.status === 404 || practice.status === 403) && wd.calls.length === c6,
        "U6 a caller who is not the owner is 403 and reaches no Desk, and the practice page answers not found and calls no Desk: " + J([stranger.status, practice.status, wd.calls.length - c6]));
    } finally { wd.sqlite.close(); }
  }
  /* U5: his own yes */
  {
    const wd = world();
    try {
      wd.sqlite.exec("UPDATE own_yes_mode SET mode='on' WHERE one=1");
      const body = out({ product: "oil", kg: 1.25, note: "spilt in the van" });
      const n0 = wd.drafts().length;
      const read = await call(wd, "/all/maker/inputs/nonrev/reading", body), r0 = read.body.reading && read.body.reading[0];
      const wrote = wd.drafts().length - n0;
      const moved = await call(wd, "/all/maker/inputs/nonrev", { ...body, yes: "0".repeat(64) });
      const booked = await call(wd, "/all/maker/inputs/nonrev", { ...body, at: stamp(), yes: read.body.hash });
      const d = losses(wd)[0];
      ok(read.status === 200 && r0 && r0.collection === "loss" && J(r0.row) === J({ date: day(0), product: "oil", kg: 1.25, why: "nonrev", note: "spilt in the van" }) && /^[0-9a-f]{64}$/.test(read.body.hash)
        && wrote === 0 && moved.status === 409 && moved.body.differs === true && booked.status === 200 && booked.body.status === "approved" && d && d.decided_by === "preapproved by Counter Admin" && losses(wd).length === 1,
        "U5 with his own yes on, the reading is the loss row and a digest, writing nothing; a yes that moved is refused; Send and book with the digest books it at once: "
        + J([read.status, r0, wrote, moved.status, booked.body, d && d.decided_by]));
    } finally { wd.sqlite.close(); }
  }
  /* ---------------- B. the page's keeping ---------------- */
  {
    const keep = (body, path = "/all/maker/inputs/nonrev", extra = {}) => E.vaultPendingOk({ path, body, ...extra });
    const good = { at: "2026-12-20T01:00:00.000Z", product: "salt", date: "2026-12-20", kg: 2, note: "a sample" };
    const bad = [["another key", { ...good, why: "x" }], ["a key short", (() => { const x = { ...good }; delete x.note; return x; })()], ["a moment not canonical", { ...good, at: "2026-12-20T01:00:00Z" }],
      ["an unknown book", { ...good, product: "sugar" }], ["a book's word in capitals", { ...good, product: "SALT" }], ["a day not a day", { ...good, date: "20 Dec" }],
      ["no units", { ...good, kg: 0 }], ["units as words", { ...good, kg: "2" }], ["a note over 300", { ...good, note: "w".repeat(301) }], ["a note of a figure", { ...good, note: 3 }]];
    const said = bad.map(([w, b]) => [w, keep(b)]);
    ok(keep(good) === true && keep({ ...good, note: null }) === true && keep({ ...good, note: "w".repeat(300) }) === true && said.every((s) => s[1] === false)
      && keep(good, "/all/maker/inputs/nonrev", { base: 1 }) === false,
      "U7 the page keeps units out for a retry only in its exact shape, a note of 300 or none: " + J(said));
  }
  /* ---------------- C. the fold and its words ---------------- */
  {
    const ENG = await import("../engine/apply.mjs");
    const FOLD = await import("../tools/fold.mjs");
    const { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
    const ctx = Object.assign(Object.create(FOLD.planCtx), { nextRid, sortBook });
    const fb = (co) => { const bk = frozenBook(); bk.STATED_STOCK = 10; bk.COUNT_ON = Object.assign({}, bk.COUNT_ON, co); return bk; };
    const ls = (id, d, kg, product = "salt") => ({ id, status: "approved", collection: "loss", row: { date: d, product, kg, why: "nonrev", note: null } });
    const ct = (id, q, d) => ({ id, status: "approved", collection: "count", row: { product: "salt", qty: q, date: d } });
    const go = (bk, rows) => ENG.applyBatch(bk, { ok: true, count: rows.length, approved: rows }, { version: "v9999", rows: Object.fromEntries(rows.map((r) => [r.id, { note: "note " + r.id }])) }, ctx);
    const logged = frozenBook().selfUseLog.length;
    const before = go(fb({ salt: "2031-01-05" }), [ls("2031-01-06T01", "2031-01-04", 2)]);
    const same = go(fb({ salt: "2031-01-05" }), [ls("2031-01-06T01", "2031-01-05", 2)]);
    const after = go(fb({ salt: "2031-01-05" }), [ls("2031-01-06T01", "2031-01-06", 2)]);
    const inBatch = go(fb({ salt: "2031-01-01" }), [ct("2031-01-06T01", 9, "2031-01-05"), ls("2031-01-06T02", "2031-01-04", 2)]);
    const never = go(fb({ salt: null }), [ls("2031-01-06T01", "2031-01-04", 2)]);
    const oilBefore = go(fb({ oil: "2031-01-05" }), [ls("2031-01-06T01", "2031-01-05", 1, "oil")]), oilAfter = go(fb({ oil: "2031-01-05" }), [ls("2031-01-06T01", "2031-01-06", 1, "oil")]);
    const row = (r) => r.book.selfUseLog.at(-1);
    ok(before.ok && before.book.STATED_STOCK === 10 && before.book.selfUseLog.length === logged + 1 && row(before).kg === 2 && row(before).why === "nonrev"
      && same.ok && same.book.STATED_STOCK === 10 && after.ok && after.book.STATED_STOCK === 8 && inBatch.ok && inBatch.book.STATED_STOCK === 9 && never.ok && never.book.STATED_STOCK === 8
      && oilBefore.ok && oilBefore.book.PROD_OPENING.oil.stated === 10 && oilAfter.ok && oilAfter.book.PROD_OPENING.oil.stated === 9,
      "U8 after the count the stated figure falls by the units; on its day or before, the row joins selfUseLog and the figure stands; a count earlier in the batch is the count; a book never counted draws; oil alike: "
      + J({ before: before.book.STATED_STOCK, same: same.book.STATED_STOCK, after: after.book.STATED_STOCK, inBatch: inBatch.book.STATED_STOCK, never: never.book.STATED_STOCK,
        oil: [oilBefore.book.PROD_OPENING.oil.stated, oilAfter.book.PROD_OPENING.oil.stated], log: before.book.selfUseLog.length - logged }));
    /* U8, the review's M1: a count dated before the book's COUNT_ON moves COUNT_ON back to its own day, so a loss after that count draws, whether it comes
       in the count's batch or a tap later */
    const oneBatch = go(fb({ salt: "2031-01-10" }), [ct("2031-01-11T01", 9, "2031-01-05"), ls("2031-01-11T02", "2031-01-07", 2)]);
    const firstTap = go(fb({ salt: "2031-01-10" }), [ct("2031-01-11T01", 9, "2031-01-05")]);
    const secondTap = firstTap.ok ? go(firstTap.book, [ls("2031-01-11T02", "2031-01-07", 2)]) : { ok: false, book: {} };
    const twoCounts = go(fb({ salt: "2031-01-01" }), [ct("2031-01-11T01", 9, "2031-01-08"), ct("2031-01-11T02", 9, "2031-01-05"), ls("2031-01-11T03", "2031-01-07", 2)]);
    ok(oneBatch.ok && secondTap.ok && firstTap.book.COUNT_ON.salt === "2031-01-05" && secondTap.book.STATED_STOCK === 7 && oneBatch.book.STATED_STOCK === 7
      && twoCounts.ok && twoCounts.book.STATED_STOCK === 7,
      "U8 a count dated before the book's last count, then a loss after it: one batch and two taps land the same figure, and of two counts in a batch the later in the list stands: "
      + J({ oneBatch: oneBatch.book.STATED_STOCK, taps: secondTap.book.STATED_STOCK, countOn: firstTap.ok && firstTap.book.COUNT_ON.salt, twoCounts: twoCounts.book.STATED_STOCK }));
    /* U9 */
    const book = { state: { COUNT_ON: { salt: "2031-01-05" }, OPEN: { position: { salt: { onHand: 1 } } } } };
    const word = (d, kg) => draftRow({ at: "x", payload: { mode: "loss", product: "salt", kg, why: "nonrev", date: d, note: null } }, book);
    const late = word("2031-01-06", 3), early = word("2031-01-05", 3);
    ok(late.collection === "loss" && /left the inventory without a sale on 2031-01-06[.] It draws stock and books no revenue/.test(late.reasoning) && /Floor's non-revenue share is measured again/.test(late.reasoning)
      && late.flags.some((f) => /Losing more than you hold/.test(f))
      && early.collection === "loss" && /explains units the count of 2031-01-05 already found short/.test(early.reasoning) && J(early.flags) === J(["Dated on or before the count of 2031-01-05, so it explains units that count already found short. The shelf figure, the shortfall and the Floor stand."]),
      "U9 after the count the drafter says it draws stock and flags more than the shelf; on the count's day it says it explains the count and raises no on-hand flag: " + J([late.reasoning, late.flags, early.reasoning, early.flags]));
  }
  /* ---------------- D. Salt Admin ---------------- */
  {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });
    const LOSS = { id: "2026-12-20T01:00:01.000Z", status: "pending", collection: "loss", product: "oil", qty: null, total: null, party: null, amends: null,
      entry: { at: "2026-12-20T01:00:01.000Z", type: "LOSS", party: "non-revenue", qty: 2, total: 0, status: "nonrev", payload: { mode: "loss", product: "oil", date: "2026-12-19", kg: 2, why: "nonrev", note: "a sample for a shop" } },
      row: { date: "2026-12-19", product: "oil", kg: 2, why: "nonrev", note: "a sample for a shop" }, flags: [],
      reasoning: "2 unit of oil left the inventory without a sale on 2026-12-19. It draws stock and books no revenue, so it lands in selfUseLog, and the Floor's non-revenue share is measured again from this day." };
    let outAns = null;   /* U14 sets a refusal here */
    const p = await richOwnerPage({ pageWork, probe: true, review: (j) => ({ ...j, drafts: [LOSS] }),
      extra: (route) => (route === "/all/maker/stock" ? JSON.parse(J(STOCK_ANSWER)) : route === "/all/maker/inputs/nonrev" ? (outAns || { ok: true, queued: false, draft: "d-out", status: "pending" }) : undefined) });
    const V = (js) => p.w.__owner(js);
    try {
      await p.work.quiet();
      /* U10 */
      const form = await openForm(p, "units-out").catch(() => null);   /* a page with no row to open it answers no form, never a crash */
      const f = (a) => byAct(p.d, "record.nonrev." + a);
      const what = form && t(form.querySelector("p.msg, p.amb-field__hint:not(.nonrev-once)"));
      const s10 = { open: !!form && !form.hidden, row: t(byAct(p.d, "need.nonrev")), inStock: !!(byAct(p.d, "need.nonrev") && byAct(p.d, "need.nonrev").closest("#nStock")),
        title: t(p.d.querySelector("#mfSheet .amb-sheet__title")), what, book: !!f("book"), date: f("date") && [f("date").type, f("date").value, f("date").max],
        units: f("units") && [f("units").type, f("units").value], note: f("note") && [f("note").type, f("note").maxLength], once: t(form && form.querySelector(".nonrev-once")), send: t(f("send")) };
      ok(s10.open && s10.inStock && s10.row === "Units out, no sale" && s10.title === "Units out"
        && /Units that left with no sale: own use, a sample, spillage, a short delivery[.] Say which in the note[.]/.test(t(form)) && s10.book
        && J(s10.date) === J(["date", today, today]) && J(s10.units) === J(["number", ""]) && J(s10.note) === J(["text", 300])
        && s10.once === "This cannot be taken back here. A wrong entry after a count is put right by the next count; its line stays in the log." && s10.send === "Record units out",
        "U10 Stock by book's Units out, no sale opens the Units out form: its line, a book, a day of today and no later, units, a note of 300, and the words that nothing takes it back here: " + J(s10));
      if (!form) return;   /* U10 has failed already: the checks after it read the form */
      /* U11 */
      const sent = () => p.posts.filter((x) => x.route === "/all/maker/inputs/nonrev").map((x) => x.body);
      const status = () => t(form.querySelector('[role="status"]'));
      f("units").value = ""; f("send").click(); await p.work.quiet();
      const noUnits = [status(), sent().length];
      f("units").value = "1.5"; f("date").value = ""; f("send").click(); await p.work.quiet();
      const noDay = [status(), sent().length];
      f("date").value = today; f("note").value = "w".repeat(301); f("send").click(); await p.work.quiet();
      const long = [status(), sent().length];
      f("note").value = ""; f("send").click(); await p.work.quiet();
      const one = sent()[0];
      ok(J(noUnits) === J(["Choose a day and units over nought. Nothing was sent.", 0]) && J(noDay) === J(["Choose a day and units over nought. Nothing was sent.", 0])
        && J(long) === J(["Keep the note to 300 characters. Nothing was sent.", 0])
        && sent().length === 1 && J(Object.keys(one)) === J(["at", "product", "date", "kg", "note"]) && new Date(one.at).toISOString() === one.at
        && one.product === "salt" && one.date === today && one.kg === 1.5 && one.note === null && status() === "Recorded. It waits under Approve.",
        "U11 no units, no day or a long note sends nothing and says so; Record units out sends exactly the moment, book, day, units and note, and says it waits under Approve: " + J([noUnits, noDay, long, one, status()]));
      /* U12: the vault shut, then open with an invented name */
      f("units").value = "0.5"; f("note").value = "a sample for a shop"; f("send").click(); await p.work.quiet();
      const shut = [status(), sent().length, V("!!vaultSheetEl&&!vaultSheetEl.hidden")];
      V("vaultShut(true)");
      V("makerVaultAt=Date.now(); makerVault={base:null,names:{'VZ9-ZZZ':'Zaphod Xe Quill (Bukit Orlen)'},places:{},slip:null}; makerVaultNotify();"); await p.work.quiet();
      f("note").value = "a sample for zaphod"; f("send").click(); await p.work.quiet();
      const hit = [status(), sent().length];
      f("note").value = "  a sample for a shop "; f("send").click(); await p.work.quiet();
      const clean = sent()[1];
      ok(shut[0] === "Vault shut. Enter its password to check the words, then send again. Nothing was sent." && shut[1] === 1 && shut[2] === true
        && hit[0] === "A name or place from your vault is in the note. Nothing was sent." && hit[1] === 1 && !/zaphod/i.test(hit[0])
        && sent().length === 2 && clean && clean.note === "a sample for a shop" && clean.kg === 0.5,
        "U12 with the vault shut a note sends nothing and asks for the vault; open, a note holding a name from it sends nothing and says so without the name, and a clean note goes trimmed: "
        + J([shut, hit, clean]));
      /* U14, the review's M2: a refusal that leaves nothing to retry keeps nothing, hides Discard, and the next Send goes as typed */
      const kept = () => V("JSON.stringify(makerSaved('/all/maker/inputs/nonrev'))");
      const discard = () => byAct(p.d, "record.nonrev.send.cancel-retained");
      const refused = (ans, kg) => {
        outAns = ans; f("units").value = kg; f("note").value = ""; f("send").click();
        return p.work.quiet().then(() => { const r = [kept(), !!discard() && discard().hidden, sent().length]; outAns = null; return r; });
      };
      const r400 = await refused({ refuse: "Choose an active book, a real date, units over nought and a note of 300 characters or fewer.", status: 400 }, "0.25");
      f("units").value = "0.75"; f("send").click(); await p.work.quiet();
      const after400 = sent().at(-1);
      const r409 = await refused({ refuse: "The same units out are already queued. Read the draft instead; units out that differ in book, day, units or note send as their own.", status: 409, detail: { queuedTwin: { at: "2026-12-20T01:00:01.000Z" } } }, "0.25");
      f("units").value = "1.25"; f("send").click(); await p.work.quiet();
      const after409 = sent().at(-1);
      ok(r400[0] === "null" && r400[1] === true && r400[2] === 3 && after400.kg === 0.75 && sent().length === 6
        && r409[0] === "null" && r409[1] === true && r409[2] === 5 && after409.kg === 1.25 && status() === "Recorded. It waits under Approve.",
        "U14 a refusal (400, or 409 as queued) keeps nothing to retry and hides Discard, and the next Send goes as typed under its own moment: "
        + J({ r400, after400: after400 && after400.kg, r409, after409: after409 && after409.kg, n: sent().length }));
      /* U13 */
      byAct(p.d, "nav.orders").click(); await p.work.quiet(); byAct(p.d, "part.orders.approve").click(); await p.work.quiet();
      const card = p.d.querySelector('#makerDrafts [data-maker-card="draft:' + LOSS.id + '"]');
      const panel = card && card.querySelector(".apdet");
      const names = panel ? [...panel.querySelectorAll(".amb-setting__label, .amb-setting__name, dt")].map(t) : [];
      const pairs = panel ? [...panel.querySelectorAll(".amb-setting")].map((r) => [t(r.querySelector(".amb-setting__label, .amb-setting__name")), t(r.querySelector(".amb-setting__value"))]) : [];
      ok(!!card && t(card.querySelector(".apverb")) === "Units out" && t(card.querySelector(".apsays")) === "2 unit of the book left the inventory without a sale on 2026-12-19."
        && J(names) === J(["Reference", "Units", "Date", "Note"]) && J(pairs.slice(1)) === J([["Units", "2 units"], ["Date", "19 Dec 2026"], ["Note", "a sample for a shop"]])
        && !/\bKg\b/.test(t(panel)) && !/nonrev|Why/.test(t(panel)),
        "U13 the Approve card for units out is titled Units out, says what moved with no book word, and its details read Units, Date and Note, with no Kg and no stored word: "
        + J([card && t(card.querySelector(".apverb")), card && t(card.querySelector(".apsays")), names, pairs]));
    } finally { p.w.close(); }
  }
}
