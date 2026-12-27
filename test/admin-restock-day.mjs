/* test/admin-restock-day.mjs: HIS RESTOCK DAY, SET ON SALT ADMIN (item 4 step A of the redundant steps review, his "Next"; the plan's section 2a).
 * Salt Admin sets and clears a book's restock day under Stock by book, by the Counter's maker, through the Desk, which checks the book against its mirror,
 * relays the day to the Counter's own store (KV expected, by expectedSet's rules) and asks for a publish: the road the Desk's own Restock date card takes.
 * Each check is red under its own mutation (test/admin-restock-day.mutations.json). Every code and day is invented.
 *  A. the road
 *   R1  a POST to /all/maker/expected from the verified owner goes through the Desk, stores the day in the Counter's KV expected and answers it
 *   R2  it marks publish:wanted in the Desk's KV, "restock date"; a refused one marks nothing
 *   R3  a book the mirror does not hold is 400 and stores nothing; an unread mirror is 503
 *   R4  on: null clears the book and leaves the others
 *   R5  a passed day and one over a year ahead are refused with the Counter's own words and status, the day kept
 *   R6  a body with any other key, or with no day, is refused at the Counter and never reaches the Desk; a GET is 405; the Desk refuses another key itself
 *   R7  the Desk's route without the maker key, or with the wrong one, is its 404, and stores nothing
 *   R8  a Desk that has not shipped the route is said "The Desk is not updated yet.", never the Counter's 404
 *  B. the practice page
 *   R10 under /all/test the day answers by the Counter's rules against the example book, stores nothing and calls no Desk; a GET is not found
 *  C. Salt Admin
 *   R9  Set a restock day under Stock by book opens a sheet: a block a book in Stock by book's order, the light in the Counter's words and what customers read;
 *       the day and Set where a day can show or one is held, Clear only while one is held; Set sends the book and the typed day, the book's buttons wait while
 *       it is out, and the answer is said and drawn on Stock by book; Clear sends null; a refusal is said in plain words with the typed day kept; no day typed
 *       sends nothing
 * Precedence against an approved purchase's Expected day is test/expected-day.mjs's (R9 to R18 there): the later write wins on one key, whichever road. */
import { readFileSync } from "node:fs";
import { world } from "./maker-trades.mjs";
import { richOwnerPage, byAct } from "./maker-act.mjs";
import { handleMaker } from "../stmt/maker.js";
import counter from "../stmt/worker.js";
import desk from "../src/worker.js";
import { signIns } from "./signins-harness.mjs";

const J = JSON.stringify;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const OWNER_ID = { email: (readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/const OWNER_EMAIL = "([^"]+)"/) || [])[1] };
/* a Kuala Lumpur day n days from today, as the Counter's rules and the page read the day */
const day = (n) => new Date(Date.now() + 8 * 36e5 + n * 864e5).toISOString().slice(0, 10);
const shown = (d) => new Date(d + "T04:00:00Z").toLocaleDateString("en-GB", { timeZone: "Asia/Kuala_Lumpur", day: "2-digit", month: "short" });
const DK = "restock-desk-key-fixture-0123456789";

function road() {
  const w = world(), smap = new Map();
  const skv = { get: async (k, type) => { const v = smap.get(k) ?? null; return type === "json" && v ? JSON.parse(v) : v; },
    put: async (k, v) => { smap.set(k, v); }, delete: async (k) => smap.delete(k), list: async () => ({ keys: [], list_complete: true }) };
  const cenv = { STMT: skv, SIGNINS: signIns(skv), STMT_DESK_KEY: DK };
  w.desk.STMT_SITE = { fetch: (url, init) => counter.fetch(new Request(url, init), cenv, { waitUntil() {} }) };
  w.desk.STMT_DESK_KEY = DK;
  const stored = () => JSON.parse(smap.get("expected") || "{}");
  const wanted = () => { const v = w.map.get("publish:wanted"); return v ? JSON.parse(v).reason : null; };
  const send = async (body, method = "POST") => {
    const before = w.calls.length;
    const r = await handleMaker(new Request("https://counter.test/all/maker/expected", method === "POST" ? { method, body: J(body) } : { method }), w.counter || counterEnv(w), "/all/maker/expected", OWNER_ID);
    return { status: r.status, j: await r.json(), desk: w.calls.slice(before) };
  };
  const direct = async (body, key, method = "POST") => {
    const r = await desk.fetch(new Request("https://desk/_internal/maker/expected", { method, headers: Object.assign({ "content-type": "application/json" }, key ? { "X-Counter-Maker-Key": key } : {}),
      ...(method === "POST" ? { body: J(body) } : {}) }), w.desk, { waitUntil() {} });
    return { status: r.status, j: await r.json().catch(() => ({})) };
  };
  return { w, smap, stored, wanted, send, direct };
}
/* world() keeps the Counter's env inside its call; this is the same env, read back from one call */
function counterEnv(w) {
  return { COUNTER_MAKER_KEY: w.desk.COUNTER_MAKER_KEY, DESK_MAKER: { fetch(request) { w.calls.push(new URL(request.url).pathname); return desk.fetch(request, w.desk, { waitUntil() {} }); } } };
}

export async function run({ ok, pageWork }) {
  /* ---------------- A. the road ---------------- */
  {
    const A = road();
    /* R1 */
    const r1 = await A.send({ product: "salt", on: day(5) });
    ok(r1.status === 200 && r1.j.ok === true && r1.j.expected && r1.j.expected.salt === day(5) && A.stored().salt === day(5) && J(r1.desk) === J(["/_internal/maker/expected"]),
      "R1 a restock day from Salt Admin goes through the Desk, is kept in the Counter's KV expected and answered: " + J([r1.status, r1.j, A.stored(), r1.desk]));
    /* R2 */
    const w2 = A.wanted();
    A.w.map.delete("publish:wanted");
    const r2 = await A.send({ product: "rice", on: day(5) });
    ok(w2 === "restock date" && r2.status === 400 && A.wanted() === null,
      "R2 a day set asks for a publish (restock date), and a refused one asks for none: " + J([w2, r2.status, A.wanted()]));
    /* R3 */
    const r3 = r2, keep3 = J(A.stored());
    const B = road();
    B.w.sqlite.exec("DELETE FROM state WHERE key='PRICING'");
    const r3b = await B.send({ product: "salt", on: day(5) });
    ok(r3.status === 400 && /not one of the book's products/.test(r3.j.error) && keep3 === J({ salt: day(5) })
      && r3b.status === 503 && /could not be read/.test(r3b.j.error) && J(B.stored()) === "{}",
      "R3 a book the Desk's mirror does not hold is refused 400 and stores nothing, and an unread mirror is 503: " + J([r3.status, r3.j, A.stored(), r3b.status, r3b.j]));
    /* R4 */
    const r4a = await A.send({ product: "oil", on: day(9) }), r4 = await A.send({ product: "salt", on: null });
    ok(r4a.status === 200 && r4.status === 200 && J(A.stored()) === J({ oil: day(9) }) && J(r4.j.expected) === J({ oil: day(9) }),
      "R4 null clears the book's day and leaves the others: " + J([r4a.status, r4.status, A.stored(), r4.j]));
    /* R5: and the Counter's refusal asks for no publish (Fable's M1: R2's refusal is the Desk's own, before the relay) */
    A.w.map.delete("publish:wanted");
    const r5a = await A.send({ product: "oil", on: "2020-01-01" }), r5b = await A.send({ product: "oil", on: day(400) });
    ok(r5a.status === 400 && r5a.j.error === "that day has passed" && r5b.status === 400 && r5b.j.error === "that is more than a year ahead" && A.stored().oil === day(9) && A.wanted() === null,
      "R5 a passed day and one over a year ahead are refused with the Counter's own words, the day kept stands, and no publish is asked for: " + J([r5a.status, r5a.j, r5b.status, r5b.j, A.stored(), A.wanted()]));
    /* R6 */
    const r6a = await A.send({ product: "oil", on: day(3), note: "x" }), r6b = await A.send({ product: "oil" }), r6c = await A.send(undefined, "GET");
    const r6d = await A.direct({ product: "oil", on: day(3), note: "x" }, A.w.desk.COUNTER_MAKER_KEY), r6e = await A.direct(undefined, A.w.desk.COUNTER_MAKER_KEY, "GET");
    const c6 = A.w.calls.length, r6f = await handleMaker(new Request("https://counter.test/all/maker/expected", { method: "POST", body: J({ product: "oil", on: day(3) }) }), counterEnv(A.w), "/all/maker/expected", { email: "x@example.test" });
    ok(r6a.status === 400 && r6a.j.error === "Send only the book and the day." && r6a.desk.length === 0 && r6b.status === 400 && r6b.desk.length === 0
      && r6c.status === 405 && r6c.desk.length === 0 && r6d.status === 400 && r6d.j.error === "Send only the book and the day." && r6e.status === 405
      && r6f.status === 403 && A.w.calls.length === c6 && A.stored().oil === day(9),
      "R6 another key or no day is refused at the Counter and never reaches the Desk, a GET is 405 at both, the Desk refuses another key itself, and a caller who is not the owner is 403 with no Desk call: "
      + J([r6a.status, r6a.j, r6a.desk, r6b.status, r6b.desk, r6c.status, r6d.status, r6d.j, r6e.status, r6f.status, A.w.calls.length - c6, A.stored()]));
    /* R7 */
    const r7a = await A.direct({ product: "oil", on: day(3) }, null), r7b = await A.direct({ product: "oil", on: day(3) }, "w".repeat(36));
    ok(r7a.status === 404 && r7b.status === 404 && A.stored().oil === day(9),
      "R7 the Desk's route without the maker key or with the wrong one is its 404, and stores nothing: " + J([r7a.status, r7b.status, A.stored()]));
    /* R8 */
    const old = { COUNTER_MAKER_KEY: "k".repeat(40), DESK_MAKER: { fetch: async () => Response.json({ ok: false, error: "not found" }, { status: 404 }) } };
    const r8 = await handleMaker(new Request("https://counter.test/all/maker/expected", { method: "POST", body: J({ product: "salt", on: day(5) }) }), old, "/all/maker/expected", OWNER_ID);
    const j8 = await r8.json();
    ok(r8.status === 503 && j8.error === "The Desk is not updated yet.",
      "R8 a Desk that has not shipped the route is said not updated yet, never the Counter's not found: " + J([r8.status, j8]));
  }
  /* ---------------- B. the practice page ---------------- */
  {
    const P = (body, method = "POST") => handleMaker(new Request("https://counter.test/all/test/maker/expected", method === "POST" ? { method, body: J(body) } : { method }), {}, "/all/maker/expected", OWNER_ID, { test: true });
    const a = await P({ product: "salt", on: day(6) }), ja = await a.json();
    const b = await P({ product: "salt", on: null }), jb = await b.json();
    const c = await P({ product: "oil", on: day(6) }), d = await P({ product: "salt", on: "2020-01-01" }), jd = await d.json(), e = await P(undefined, "GET");
    ok(a.status === 200 && ja.test === true && J(ja.expected) === J({ salt: day(6) }) && b.status === 200 && J(jb.expected) === "{}"
      && c.status === 400 && d.status === 400 && jd.error === "that day has passed" && e.status === 404,
      "R10 the practice page's restock day answers by the Counter's rules against the example book, with no Desk and no store in its env to reach, and a GET is not found: "
      + J([a.status, ja, b.status, jb, c.status, d.status, jd, e.status]));
  }
  /* ---------------- C. Salt Admin ---------------- */
  {
    const stock = { ok: true, today: day(0), books: { salt: { shelf: 6, free: 4, commit: 2, coverDays: 3, transit: 0, light: "amber" }, oil: { shelf: 30, free: 30, commit: 0, coverDays: null, transit: 0, light: "green" },
      rice: { shelf: 0, free: 0, commit: 0, coverDays: 0, transit: 0, light: "red" }, gas: { shelf: 20, free: 20, commit: 0, coverDays: null, transit: 0, light: "green" } }, by: { salt: day(4), gas: day(8) } };
    const answers = [];
    /* each stock read is a copy, as the wire gives it; stockHeld holds the next one */
    let stockHeld = null, stockReads = 0;
    const stockRead = () => { stockReads++; if (stockHeld) { const h = stockHeld; stockHeld = null; return h; } return JSON.parse(J(stock)); };
    const p = await richOwnerPage({ pageWork, extra: (route, body) => (route === "/all/maker/stock" ? stockRead() : route === "/all/maker/expected" ? answers.shift() : undefined) });
    /* while an answer is held, quiet() would wait out its minute: settle(k) waits only until no more than the k held reads are in flight, over three turns */
    const settle = async (k = 1) => { const end = Date.now() + 60000; for (let still = 0; still < 3 && Date.now() < end; ) { await new Promise((r) => setImmediate(r)); still = p.work.inFlight() <= k ? still + 1 : 0; } };
    try {
      await p.work.quiet();
      byAct(p.d, "nav.needs").click(); await p.work.quiet();
      const row = byAct(p.d, "need.restock");
      const sheet = () => p.d.getElementById("vSheet");
      const block = (b) => sheet() && sheet().querySelector('.arestock__book[data-book="' + b + '"]');
      const note = (b) => t(block(b) && block(b).querySelector('p[role="status"]'));
      const btn = (b, word) => block(b) && [...block(b).querySelectorAll("button")].find((x) => x.getAttribute("data-act") === "need.restock-" + word);
      const field = (b) => block(b) && block(b).querySelector('input[type="date"][data-restock="' + b + '"]');
      const posts = () => p.posts.filter((x) => x.route === "/all/maker/expected").map((x) => x.body);
      const lot = (b) => t(p.d.querySelector('#nStock li[data-book="' + b + '"] .amb-row__age'));
      row && row.click(); await p.work.quiet();
      const order = sheet() ? [...sheet().querySelectorAll(".arestock__book")].map((x) => x.getAttribute("data-book")) : [];
      const s0 = { title: t(sheet() && sheet().querySelector(".amb-sheet__title")), order, notes: ["rice", "salt", "oil", "gas"].map(note),
        fields: ["rice", "salt", "oil", "gas"].map((b) => (field(b) ? field(b).value : null)), clear: ["rice", "salt", "oil", "gas"].map((b) => !!btn(b, "clear")), set: ["rice", "salt", "oil", "gas"].map((b) => !!btn(b, "set")),
        words: sheet() ? [...sheet().querySelectorAll(".arestock__book .maker-facts strong")].map(t) : [] };
      ok(!!row && row.closest("#nStock") && t(row) === "Set a restock day" && s0.title === "Restock day" && J(s0.order) === J(["rice", "salt", "oil", "gas"])
        && J(s0.words) === J(["Out of stock", "Low on stock", "Available", "Available"])
        && J(s0.notes) === J(["No day set. Customers see the light alone.", "Customers read: More by " + shown(day(4)) + ".", "No day needed while green.", "Set for " + shown(day(8)) + ". Customers see it once the light is not green."])
        && J(s0.fields) === J(["", day(4), null, day(8)]) && J(s0.set) === J([true, true, false, true]) && J(s0.clear) === J([false, true, false, true]),
        "R9a Set a restock day under Stock by book opens a sheet, a block a book worst first with its light and what customers read, the day and Set where it can show, Clear only while one is held: " + J(s0));
      /* Set, held while out, then answered */
      let release;
      answers.push(new Promise((res) => { release = res; }));
      field("salt").value = day(7);   /* typed for another book and not sent (Fable's M3) */
      field("rice").value = day(6);
      btn("rice", "set").click(); await settle();
      const busy = { sent: J(posts()), set: btn("rice", "set") && btn("rice", "set").disabled, word: t(btn("rice", "set")), other: btn("salt", "set") && btn("salt", "set").disabled, typed: field("rice") && field("rice").value, salt: field("salt") && field("salt").value };
      release({ ok: true, expected: { salt: day(4), gas: day(8), rice: day(6) } }); await p.work.quiet();
      const saltAfter = field("salt") && field("salt").value;
      ok(busy.sent === J([{ product: "rice", on: day(6) }]) && busy.set === true && busy.word === "Sending." && busy.other === false && busy.typed === day(6)
        && note("rice") === "Set. Customers read: More by " + shown(day(6)) + "." && !!btn("rice", "clear") && btn("rice", "set").disabled === false && lot("rice") === "Lot due " + shown(day(6))
        && busy.salt === day(7) && saltAfter === day(7),
        "R9b Set sends the book and the typed day, the book's buttons wait while it is out, the answer is said on its line and drawn on Stock by book, and a day typed for another book stays: "
        + J([busy, note("rice"), !!btn("rice", "clear"), lot("rice"), saltAfter]));
      /* Clear */
      let releaseC;
      answers.push(new Promise((res) => { releaseC = res; }));
      btn("salt", "clear").click(); await settle();
      const cBusy = { clear: btn("salt", "clear") && btn("salt", "clear").disabled, word: t(btn("salt", "clear")), set: btn("salt", "set") && btn("salt", "set").disabled };
      releaseC({ ok: true, expected: { gas: day(8), rice: day(6) } }); await p.work.quiet();
      ok(J(posts()[1]) === J({ product: "salt", on: null }) && note("salt") === "Cleared. No day set. Customers see the light alone." && !btn("salt", "clear") && !!field("salt") && field("salt").value === ""
        && cBusy.clear === true && cBusy.word === "Sending." && cBusy.set === true,
        "R9c Clear sends the book and null, waits with Set while out, says what customers read now, and offers no Clear once no day is held: " + J([posts()[1], cBusy, note("salt"), !!btn("salt", "clear")]));
      /* a refusal, then no day typed */
      answers.push({ refuse: "that day has passed", status: 400 });
      field("rice").value = "2020-01-02";
      btn("rice", "set").click(); await p.work.quiet();
      const refusedNote = t(block("rice").querySelector('p[role="status"]').firstChild), refusedDetail = !!block("rice").querySelector('p[role="status"] details'), refusedTyped = field("rice").value, refusedRole = block("rice").querySelector("p.amb-field__hint").getAttribute("role"), refusedSet = btn("rice", "set").disabled;
      const n0 = posts().length;
      field("salt").value = "";
      btn("salt", "set").click(); await p.work.quiet();
      ok(refusedNote === "That day has passed. Choose today or a later day." && refusedDetail && refusedRole === "status" && refusedTyped === "2020-01-02" && refusedSet === false
        && posts().length === n0 && note("salt") === "Choose the day first." && J(posts()[2]) === J({ product: "rice", on: "2020-01-02" }),
        "R9d a refusal is said in plain words on the book's line with the typed day kept and Set offered again, and Set with no day typed sends nothing and says so: " + J([refusedNote, refusedDetail, refusedRole, refusedTyped, refusedSet, posts().length, n0, note("salt")]));
      /* R9e: a sheet closed and opened again while a Set is out is answered all the same (Fable's M2); a green book's answer is its note alone (L4); Close gives the focus to the row again (L2) */
      let releaseE;
      answers.push(new Promise((res) => { releaseE = res; }));
      field("gas").value = day(10);
      btn("gas", "set").click(); await settle();
      sheet().querySelector('[data-act="vend.sheet-close"]').click(); await settle();
      const shut = !sheet();
      byAct(p.d, "need.restock").click(); await settle();
      const reBusy = btn("gas", "set") && btn("gas", "set").disabled;
      releaseE({ ok: true, expected: { gas: day(10), rice: day(6) } }); await p.work.quiet();
      const eSet = btn("gas", "set") && btn("gas", "set").disabled, eNote = note("gas");
      sheet() && sheet().querySelector('[data-act="vend.sheet-close"]').click(); await p.work.quiet();
      const focused = p.d.activeElement && p.d.activeElement.getAttribute("data-act");
      ok(shut && reBusy === true && eSet === false && eNote === "Set for " + shown(day(10)) + ". Customers see it once the light is not green." && lot("gas") === "Lot due " + shown(day(10)) && focused === "need.restock",
        "R9e a sheet closed and opened again while a Set is out shows its answer and offers Set again, a green book's answer reads as its note, and Close gives the focus back to the row: "
        + J([shut, reBusy, eSet, eNote, lot("gas"), focused]));
      /* R9f: a stock read that left before a Set and lands after it keeps the day just set (L1) */
      let releaseF;
      stockHeld = new Promise((res) => { releaseF = res; });
      const reads0 = stockReads, i5 = p.intervals.filter((x) => x.ms === 5000 && !x.off)[0];
      if (i5) i5.f();
      await settle();
      const ticked = !!i5, asked = stockReads - reads0;
      byAct(p.d, "need.restock").click(); await settle();
      answers.push({ ok: true, expected: { gas: day(10), rice: day(12) } });
      field("rice").value = day(12);
      btn("rice", "set").click(); await settle();
      releaseF(JSON.parse(J(stock))); await p.work.quiet();
      ok(ticked && asked === 1 && lot("rice") === "Lot due " + shown(day(12)),
        "R9f a stock read that left before a Set and lands after it keeps the day just set on Stock by book: " + J([ticked, asked, lot("rice")]));
    } finally { p.w.close(); }
  }
}
