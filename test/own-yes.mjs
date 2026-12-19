/* 19 Dec 2026 (his pick "Build 1 to 3" of the redundant steps review, item 1): HIS OWN ENTRIES ARE APPROVED BY THE SEND THAT MAKES THEM.
 *
 * Salt Admin reads an entry of his own before it is sent (POST /all/maker/inputs/<op>/reading, the drafts the Desk would make, writing nothing),
 * puts them on a sheet, and Send and book sends the entry with `yes`, the digest of what it drew. The Desk reads it again at Send and refuses a
 * digest that moved (409 differs, nothing queued), files the yes before the entry is queued, and spends it once the rows are drafted, only on an
 * equal digest of the stored drafts, through the hand road (decideDraft), as "preapproved by Counter Admin". Anything else waits under Approve as
 * before. The switch is D1 own_yes_mode (migrations/0026), shipped off: with it off nothing changes, and the page reads nothing first.
 *
 * Every check runs the real Counter bridge and the real Desk Worker on an in-memory D1 (test/maker-trades.mjs world), and the page checks the real
 * Salt Admin page over them (test/maker-loan-twin.mjs ownerLoan). Its mutations: ./own-yes.mutations.json. */
import { world } from "./maker-trades.mjs";
import { ownerLoan } from "./maker-loan-twin.mjs";
import { runDrafter, ownDigest } from "../src/drafter.js";
import { spendOwnYes } from "../src/worker.js";

const stamp = (n) => "2099-10-05T01:00:" + String(n).padStart(2, "0") + ".000Z";
const loan = (patch = {}) => ({ at: stamp(1), form: "salt", direction: "out", product: "salt", code: "CX1-ZED", date: "2099-10-05", amount: 2, ...patch });
const buy = (patch = {}) => ({ at: stamp(1), product: "salt", party: "SX1-ZED", date: "2099-10-05", qty: 2, total: 80, cash: 0, movedUnits: 0, handover: null, freight: 0,
  extras: [{ product: "oil", qty: 2, total: 30, cash: 0, movedUnits: 0 }], ...patch });
const HEX = /^[0-9a-f]{64}$/, BY = "preapproved by Counter Admin";
const on = (wd) => wd.sqlite.exec("UPDATE own_yes_mode SET mode='on' WHERE one=1");
const call = async (wd, path, body) => { const r = await wd.call(path, body); return { status: r.status, body: await r.json() }; };
const yeses = (wd) => wd.sqlite.prepare("SELECT * FROM own_yes ORDER BY id").all();
const requests = (wd) => wd.sqlite.prepare("SELECT id FROM maker_request").all().length;
const queued = (wd) => [...wd.map.keys()].filter((k) => k.startsWith("q:")).length;
const J = JSON.stringify;
const ctx = { waitUntil() {} };

export async function run({ ok, pageWork }) {
  /* ---- the switch off: as before ---- */
  const off = world();
  try {
    const cat = await call(off, "/all/maker/inputs");
    ok(cat.status === 200 && !("ownYes" in cat.body), "own yes: with the switch off the catalogue says nothing of it, so the page reads nothing before Send: " + J(Object.keys(cat.body)));
    const read = await call(off, "/all/maker/inputs/loan/reading", loan());
    ok(read.status === 200 && read.body.off === true && read.body.switched === "off" && !read.body.reading && off.drafts().length === 0 && requests(off) === 0,
      "own yes: a reading with the switch off says the switch is off, and writes nothing: " + J(read.body));
    const sent = await call(off, "/all/maker/inputs/loan", loan({ yes: "a".repeat(64) }));
    ok(sent.status === 200 && sent.body.status === "pending" && off.drafts()[0].status === "pending" && !off.drafts()[0].decided_by && yeses(off).length === 0,
      "own yes: a Send carrying a yes with the switch off waits under Approve and files nothing: " + J(sent.body));
  } finally { off.sqlite.close(); }

  /* ---- the switch on: read, then Send and book ---- */
  const wd = world();
  try {
    on(wd);
    const cat = await call(wd, "/all/maker/inputs");
    ok(cat.status === 200 && cat.body.ownYes === true, "own yes: with the switch on the catalogue says so");
    const before = [wd.drafts().length, requests(wd), queued(wd), yeses(wd).length];
    const read = await call(wd, "/all/maker/inputs/loan/reading", loan());
    const r0 = read.body.reading && read.body.reading[0];
    ok(read.status === 200 && Array.isArray(read.body.reading) && read.body.reading.length === 1 && r0.collection === "loan" && r0.row.party === "CX1-ZED"
      && r0.row.valueKg === 2 && /Lent 2 unit/.test(r0.reasoning) && HEX.test(read.body.hash),
      "own yes: a loan's reading is the row the Desk would book, its words and a digest: " + J(read.body).slice(0, 300));
    ok(J([wd.drafts().length, requests(wd), queued(wd), yeses(wd).length]) === J(before),
      "own yes: a reading drafts, claims, queues and files nothing: " + J([wd.drafts().length, requests(wd), queued(wd), yeses(wd).length]));
    const again = await call(wd, "/all/maker/inputs/loan/reading", loan());
    ok(again.body.hash === read.body.hash, "own yes: the same entry read twice gives the same digest");
    const other = await call(wd, "/all/maker/inputs/loan/reading", loan({ amount: 3 }));
    ok(HEX.test(other.body.hash) && other.body.hash !== read.body.hash, "own yes: another figure reads as another digest");

    /* a yes that is not what the Desk reads at Send is refused, and nothing is queued */
    const stale = await call(wd, "/all/maker/inputs/loan", loan({ yes: "0".repeat(64) }));
    ok(stale.status === 409 && stale.body.differs === true && /moved since you read them/.test(stale.body.error)
      && wd.drafts().length === 0 && requests(wd) === 0 && queued(wd) === 0 && yeses(wd).length === 0,
      "own yes: a Send whose yes differs from the Desk's own reading is refused as moved, through the Counter, and queues, claims and files nothing: " + J(stale.body));

    /* the yes equal: booked at once, by the hand road */
    const booked = await call(wd, "/all/maker/inputs/loan", loan({ at: stamp(2), yes: read.body.hash }));
    const d = wd.drafts()[0], y = yeses(wd);
    ok(booked.status === 200 && booked.body.status === "approved" && d.status === "approved" && d.decided_by === BY && J(d.row) === J(r0.row),
      "own yes: a Send carrying the yes it read is booked at once, preapproved by Counter Admin, its row the one he read: " + J([booked.body, d.status, d.decided_by]));
    ok(y.length === 1 && y[0].id === stamp(2) && y[0].status === "applied" && y[0].hash === read.body.hash && y[0].tapped_by === "Counter Admin" && y[0].decided_at,
      "own yes: his yes is filed once for its row and marked applied: " + J(y));

    /* no yes, switch on: as before */
    const plain = await call(wd, "/all/maker/inputs/loan", loan({ at: stamp(3), amount: 3 }));
    ok(plain.status === 200 && plain.body.status === "pending" && yeses(wd).length === 1,
      "own yes: a Send with no yes waits under Approve and files nothing, the switch on or off: " + J(plain.body));

    /* out of the scope: a correction is never read, nor its yes taken; a sale has no reading */
    const corr = await call(wd, "/all/maker/inputs/ledger-amend/reading", { at: stamp(4), rid: "l001", kind: "Correction", date: "2099-10-05", fields: { qty: 1 } });
    ok(corr.status === 200 && corr.body.off === true && corr.body.switched === undefined && !corr.body.reading,
      "own yes: a correction is out of the scope: its reading says so, the switch aside: " + J(corr.body));
    const corrSend = await call(wd, "/all/maker/inputs/ledger-amend", { at: stamp(4), rid: "l001", kind: "Correction", date: "2099-10-05", fields: { qty: 1 }, yes: read.body.hash });
    ok(corrSend.status >= 400 && yeses(wd).length === 1, "own yes: a correction carrying a yes is refused as any unknown field is, and files nothing: " + corrSend.status);
    const saleRead = await call(wd, "/all/maker/inputs/sale/reading", { at: stamp(5) });
    ok(saleRead.status === 404, "own yes: a sale has no reading: " + saleRead.status);
  } finally { wd.sqlite.close(); }

  /* ---- several rows at once: a two-book purchase ---- */
  const two = world();
  try {
    on(two);
    const read = await call(two, "/all/maker/inputs/purchase/reading", buy());
    ok(read.status === 200 && read.body.reading && read.body.reading.length === 2 && read.body.reading.every((r) => r.collection === "purchases")
      && J(read.body.reading.map((r) => r.row.product || "salt")) === J(["salt", "oil"]) && HEX.test(read.body.hash),
      "own yes: a two-book purchase reads as its two lots: " + J(read.body).slice(0, 300));
    const sent = await call(two, "/all/maker/inputs/purchase", buy({ yes: read.body.hash }));
    ok(sent.status === 200 && sent.body.drafts && sent.body.drafts.every((x) => x.status === "approved") && two.drafts().every((x) => x.decided_by === BY)
      && yeses(two).length === 2 && yeses(two).every((x) => x.status === "applied"),
      "own yes: Send and book on a two-book purchase books both lots, a yes for each, all applied: " + J(sent.body));
  } finally { two.sqlite.close(); }

  /* ---- spending a yes: what decides ---- */
  const sp = world();
  try {
    on(sp);
    const file = (id, request, hash) => sp.sqlite.prepare("INSERT INTO own_yes (id,request,hash,status,tapped_by,at) VALUES (?,?,?,'waiting','Counter Admin',?)").run(id, request, hash, stamp(0));
    const fp = (id) => sp.drafts().find((x) => x.id === id).entry.makerRequest;
    const stored = (id) => { const x = sp.drafts().find((r) => r.id === id); return [{ collection: x.collection, row: x.row, flags: x.flags, amends: x.amends, amendKind: x.amend_kind }]; };
    const yesOf = (request) => sp.sqlite.prepare("SELECT status,why FROM own_yes WHERE request=?").get(request);
    const status = (id) => sp.drafts().find((x) => x.id === id).status;

    await call(sp, "/all/maker/inputs/loan", loan({ at: stamp(10), amount: 1 }));
    file(stamp(10), fp(stamp(10)), "f".repeat(64));
    const moved = await spendOwnYes(sp.desk, ctx, fp(stamp(10)));
    ok(moved && moved.status === "differs" && /came out different/.test(moved.why) && status(stamp(10)) === "pending" && yesOf(fp(stamp(10))).status === "differs",
      "own yes: a stored row that is not what he read is not booked: the yes is marked differs, with why, and the row waits under Approve: " + J(moved));

    await call(sp, "/all/maker/inputs/loan", loan({ at: stamp(11), amount: 3 }));
    file(stamp(11), fp(stamp(11)), await ownDigest(stored(stamp(11))));
    const equal = await spendOwnYes(sp.desk, ctx, fp(stamp(11)));
    ok(equal && equal.status === "applied" && status(stamp(11)) === "approved" && sp.drafts().find((x) => x.id === stamp(11)).decided_by === BY,
      "own yes: a yes filed for a row another pass drafts is spent by the next look, on an equal digest: " + J(equal));
    const twice = await spendOwnYes(sp.desk, ctx, fp(stamp(11)));
    ok(twice === null, "own yes: a yes spent is spent once");

    await call(sp, "/all/maker/inputs/loan", loan({ at: stamp(12), amount: 4 }));
    await call(sp, "/all/maker/drafts/" + encodeURIComponent(stamp(12)) + "/approve", {});
    file(stamp(12), fp(stamp(12)), "e".repeat(64));
    const hand = await spendOwnYes(sp.desk, ctx, fp(stamp(12)));
    ok(hand && hand.status === "applied" && !hand.why && sp.drafts().find((x) => x.id === stamp(12)).decided_by === "Counter Admin",
      "own yes: a row he approved by hand first spends the yes, and stays his hand's: " + J(hand));

    await call(sp, "/all/maker/inputs/loan", loan({ at: stamp(13), amount: 5 }));
    await call(sp, "/all/maker/drafts/" + encodeURIComponent(stamp(13)) + "/reject", {});
    file(stamp(13), fp(stamp(13)), await ownDigest(stored(stamp(13))));
    const rejected = await spendOwnYes(sp.desk, ctx, fp(stamp(13)));
    ok(rejected && rejected.status === "void" && /decided under Approve first/.test(rejected.why) && status(stamp(13)) === "rejected",
      "own yes: a row rejected first voids the yes and is never booked: " + J(rejected));

    /* the switch turned off, a yes too old, or a row that is another entry's: void, never booked */
    await call(sp, "/all/maker/inputs/loan", loan({ at: stamp(15), amount: 6 }));
    file(stamp(15), fp(stamp(15)), await ownDigest(stored(stamp(15))));
    sp.sqlite.exec("UPDATE own_yes_mode SET mode='off' WHERE one=1");
    const offNow = await spendOwnYes(sp.desk, ctx, fp(stamp(15)));
    on(sp);
    ok(offNow && offNow.status === "void" && /switch was turned off/.test(offNow.why) && status(stamp(15)) === "pending",
      "own yes: a yes waiting when the switch is turned off is void, and its row waits under Approve: " + J(offNow));
    await call(sp, "/all/maker/inputs/loan", loan({ at: stamp(16), amount: 7 }));
    sp.sqlite.prepare("INSERT INTO own_yes (id,request,hash,status,tapped_by,at) VALUES (?,?,?,'waiting','Counter Admin',?)")
      .run(stamp(16), fp(stamp(16)), await ownDigest(stored(stamp(16))), new Date(Date.now() - 11 * 60000).toISOString());
    const old = await spendOwnYes(sp.desk, ctx, fp(stamp(16)));
    ok(old && old.status === "void" && /waited too long/.test(old.why) && status(stamp(16)) === "pending",
      "own yes: a yes whose row was drafted more than ten minutes after his Send is void, and the row waits under Approve: " + J(old));
    await call(sp, "/all/maker/inputs/loan", loan({ at: stamp(17), amount: 8 }));
    file(stamp(17), "another-request", await ownDigest(stored(stamp(17))));
    const theirs = await spendOwnYes(sp.desk, ctx, "another-request");
    ok(theirs && theirs.status === "void" && /another entry's/.test(theirs.why) && status(stamp(17)) === "pending",
      "own yes: a yes never books a row another entry made: " + J(theirs));

    /* two passes that read one waiting yes at once: the first to claim it spends it, the other leaves it alone */
    await call(sp, "/all/maker/inputs/loan", loan({ at: stamp(18), amount: 9 }));
    file(stamp(18), fp(stamp(18)), await ownDigest(stored(stamp(18))));
    const db = sp.desk.SALT_LEDGER, prep = db.prepare.bind(db);
    let inner = null;
    db.prepare = (sql) => {
      const st = prep(sql);
      if (!/SET status='spending'/.test(sql)) return st;
      return { bind: (...a) => { const b = st.bind(...a); return { run: async () => { db.prepare = prep; inner = await spendOwnYes(sp.desk, ctx, fp(stamp(18))); return b.run(); } }; } };
    };
    const outer = await spendOwnYes(sp.desk, ctx, fp(stamp(18)));
    db.prepare = prep;
    ok(inner && inner.status === "applied" && outer === null && status(stamp(18)) === "approved" && yesOf(fp(stamp(18))).status === "applied",
      "own yes: two passes that read one waiting yes at once spend it once: the first claims it, the second leaves it: " + J([inner, outer]));

    /* a pass that finds the switch off voids only a yes still waiting, never one another pass has claimed */
    await call(sp, "/all/maker/inputs/loan", loan({ at: stamp(19), amount: 10 }));
    file(stamp(19), fp(stamp(19)), await ownDigest(stored(stamp(19))));
    db.prepare = (sql) => {
      if (sql.includes("own_yes_mode")) {
        db.prepare = prep;
        sp.sqlite.prepare("UPDATE own_yes SET status='spending' WHERE request=?").run(fp(stamp(19)));
        sp.sqlite.exec("UPDATE own_yes_mode SET mode='off' WHERE one=1");
      }
      return prep(sql);
    };
    const late = await spendOwnYes(sp.desk, ctx, fp(stamp(19)));
    db.prepare = prep; on(sp);
    ok(yesOf(fp(stamp(19))).status === "spending" && status(stamp(19)) === "pending",
      "own yes: a void found before the claim leaves a yes another pass has claimed to that pass: " + J([late, yesOf(fp(stamp(19)))]));

    file(stamp(14), "no-such-request", "d".repeat(64));
    const early = await spendOwnYes(sp.desk, ctx, "no-such-request");
    ok(early === null && yesOf("no-such-request").status === "waiting", "own yes: a yes whose row is not drafted yet waits for the pass that drafts it");

    /* a row of a trip whose other rows wait, outside his request, is not booked by his yes */
    const tripRow = (id, request) => sp.sqlite.prepare(
      "INSERT INTO draft (id,status,collection,entry,row,reasoning,flags,drafter,drafted_at) VALUES (?,'pending','sales',?,?,'',?,'cloud-drafter',?)"
    ).run(id, J({ at: id, ...(request ? { makerRequest: request } : {}), payload: {} }), J({ trip: "t9", qty: 1, total: 10, customer: "CX1-ZED" }), "[]", stamp(0));
    tripRow(stamp(20), "trip-request"); tripRow(stamp(21), null);
    file(stamp(20), "trip-request", await ownDigest(stored(stamp(20))));
    const trip = await spendOwnYes(sp.desk, ctx, "trip-request");
    ok(trip && trip.status === "differs" && /other rows waiting/.test(trip.why) && status(stamp(20)) === "pending" && status(stamp(21)) === "pending",
      "own yes: a row whose trip has other rows waiting is left under Approve, the trip whole: " + J(trip));

    /* whatever is thrown once a yes is claimed, it is settled with why, never left half spent */
    tripRow(stamp(22), "throw-request");
    file(stamp(22), "throw-request", await ownDigest(stored(stamp(22))));
    db.prepare = (sql) => { if (sql.includes("$.trip")) throw new Error("the trip could not be read"); return prep(sql); };
    let threw = null, thrown = null;
    try { thrown = await spendOwnYes(sp.desk, ctx, "throw-request"); } catch (e) { threw = String(e); }
    db.prepare = prep;
    ok(!threw && thrown && thrown.status === "differs" && /could not be booked at Send, so it waits under Approve: the trip could not be read/.test(thrown.why)
      && yesOf("throw-request").status === "differs" && status(stamp(22)) === "pending",
      "own yes: a throw after the claim marks the yes differs, with what was thrown, and the row waits under Approve: " + J([threw, thrown, yesOf("throw-request")]));
  } finally { sp.sqlite.close(); }

  /* ---- a request cut off after its entry was queued: the next pass that drafts its row spends the yes ---- */
  const cut = world();
  try {
    on(cut);
    const read = await call(cut, "/all/maker/inputs/loan/reading", loan({ at: stamp(50) }));
    await call(cut, "/all/maker/inputs/loan", loan({ at: stamp(50) }));
    const request = cut.drafts()[0].entry.makerRequest;
    cut.sqlite.prepare("DELETE FROM draft WHERE id=?").run(stamp(50));   /* as if the request had died before its drafter ran: the entry queued, the yes filed */
    cut.sqlite.prepare("INSERT INTO own_yes (id,request,hash,status,tapped_by,at) VALUES (?,?,?,'waiting','Counter Admin',?)").run(stamp(50), request, String(read.body.hash), stamp(0));
    await call(cut, "/all/maker/inputs/stock-count", { at: stamp(51), product: "salt", qty: 10, date: "2099-10-05" });   /* any later request runs a pass */
    const row = cut.drafts().find((x) => x.id === stamp(50));
    ok(row && row.status === "approved" && row.decided_by === BY && yeses(cut).find((x) => x.id === stamp(50)).status === "applied",
      "own yes: a request cut off after its entry was queued is booked by the next pass that drafts its row: " + J(row && [row.status, row.decided_by]));
  } finally { cut.sqlite.close(); }

  /* ---- another pass drafts the row between the queue and the request's own pass: the request spends the yes itself ---- */
  const race = world();
  try {
    on(race);
    const read = await call(race, "/all/maker/inputs/loan/reading", loan({ at: stamp(58) }));
    const put = race.kv.put;
    let once = true;
    race.kv.put = async (k, v) => { await put(k, v); if (once && k.startsWith("q:")) { once = false; await runDrafter(race.desk); } };   /* a pass that tells nobody, as an order's road runs */
    const sent = await call(race, "/all/maker/inputs/loan", loan({ at: stamp(58), yes: read.body.hash }));
    race.kv.put = put;
    ok(!once && sent.body.status === "approved" && race.drafts()[0].decided_by === BY,
      "own yes: a row another pass drafted first is still booked by the request that carried the yes: " + J(sent.body));
  } finally { race.sqlite.close(); }

  /* ---- a row that comes out different at the draft: the Send says why it was not booked ---- */
  const diff = world();
  try {
    on(diff);
    const read = await call(diff, "/all/maker/inputs/loan/reading", loan({ at: stamp(57) }));
    const put = diff.kv.put;
    let once = true;
    diff.kv.put = async (k, v) => {
      await put(k, v);
      if (once && k.startsWith("q:")) { once = false; await runDrafter(diff.desk); diff.sqlite.exec("UPDATE draft SET row=json_set(row,'$.note','moved')"); }
    };
    const sent = await call(diff, "/all/maker/inputs/loan", loan({ at: stamp(57), yes: read.body.hash }));
    diff.kv.put = put;
    ok(sent.status === 200 && sent.body.status === "pending" && sent.body.own && sent.body.own.status === "differs" && /came out different/.test(sent.body.own.why),
      "own yes: a Send whose row came out different is not booked, and its answer says why: " + J(sent.body));
  } finally { diff.sqlite.close(); }

  /* ---- the drafter names the rows of his own it made, for the pass to spend their yes ---- */
  const dr = world();
  try {
    await call(dr, "/all/maker/inputs/loan", loan({ at: stamp(30) }));
    dr.sqlite.prepare("DELETE FROM draft WHERE id=?").run(stamp(30));
    const pass = await runDrafter(dr.desk);
    ok(pass.drafted === 1 && J(pass.own) === J([stamp(30)]), "own yes: a drafter pass names each row of his own it made: " + J(pass.own));
    const none = await runDrafter(dr.desk);
    ok(!none.own, "own yes: a pass that made none names none");
  } finally { dr.sqlite.close(); }

  /* ---- the page ---- */
  const pOff = world(), pageOff = await ownerLoan(pOff, pageWork);
  try {
    pageOff.click();
    const atOnce = pageOff.sent.length;
    await pageOff.quiet();
    ok(atOnce === 1, "own yes page: with the switch off, the tap sends at once, in the same turn, as before: " + atOnce);
    ok(pageOff.sent.length === 1 && pageOff.sent[0].path === "/all/maker/inputs/loan" && !("yes" in pageOff.sent[0].body) && pageOff.asked.length === 0
      && /Sent[.] It waits under Approve/.test(pageOff.status()),
      "own yes page: with the switch off, Send sends once, reads nothing first, asks nothing: " + J(pageOff.sent.map((s) => s.path)));
  } finally { pOff.sqlite.close(); pageOff.dom.window.close(); }

  const pOn = world(); on(pOn);
  const page = await ownerLoan(pOn, pageWork);
  try {
    await page.tap();
    const read = page.sent.find((s) => s.path === "/all/maker/inputs/loan/reading"), send = page.sent.find((s) => s.path === "/all/maker/inputs/loan");
    const expect = read ? (await call(pOn, "/all/maker/inputs/loan/reading", read.body)).body.hash : null;
    ok(read && send && page.sent.indexOf(read) < page.sent.indexOf(send) && page.asked.length === 1 && /^Book it now[?]/.test(page.asked[0])
      && /Lent 2 unit/.test(page.asked[0]) && /Send and book/.test(page.asked[0]),
      "own yes page: with the switch on, Send reads the entry first and puts the row the Desk would book on a sheet: " + J(page.asked));
    ok(send && HEX.test(send.body.yes) && send.body.yes === expect && J(Object.keys(read.body).sort()) === J(Object.keys(send.body).filter((k) => k !== "yes").sort()),
      "own yes page: Send and book sends the entry it read, with the digest it was answered as its yes");
    ok(pOn.drafts().length === 1 && pOn.drafts()[0].decided_by === BY && /Sent[.] It is booked[.]/.test(page.status()) && !page.retained() && !page.cancelShown(),
      "own yes page: the row is booked at once and the line says so: " + page.status());
    ok(!JSON.stringify(page.dom.window.localStorage).includes(send && send.body.yes || "x".repeat(64)), "own yes page: the yes is never kept on the phone");

    /* booked not, the line says why */
    const put = pOn.kv.put;
    let once = true;
    pOn.kv.put = async (k, v) => {
      await put(k, v);
      if (once && k.startsWith("q:")) { once = false; await runDrafter(pOn.desk); pOn.sqlite.exec("UPDATE draft SET row=json_set(row,'$.note','moved') WHERE status='pending'"); }
    };
    page.set("Units", "5");
    await page.tap();
    pOn.kv.put = put;
    ok(!once && pOn.drafts().length === 2 && pOn.drafts()[1].status === "pending"
      && /Sent[.] It waits under Approve[.] Not booked at Send: its row came out different from what you read, so it waits under Approve[.]/.test(page.status()),
      "own yes page: a Send whose row came out different says it waits under Approve and why: " + page.status());

    /* Not yet sends nothing */
    page.answer(false);
    page.set("Units", "3");
    const n = page.sent.length;
    await page.tap();
    ok(page.sent.length === n + 1 && page.sent.at(-1).path === "/all/maker/inputs/loan/reading" && pOn.drafts().length === 2
      && /Not sent[.] Nothing was recorded[.]/.test(page.status()) && !page.retained() && !page.cancelShown(),
      "own yes page: Not yet sends nothing and keeps nothing: " + page.status());

    /* what he read moved before his Send: nothing queued, nothing kept, the next Send reads again */
    page.answer(true);
    const real = pOn.call;
    pOn.call = async (path, body) => {
      const r = await real(path, body);
      if (!/[/]reading$/.test(path)) return r;
      const j = await r.json(); j.hash = "c".repeat(64);
      return new Response(J(j), { status: r.status, headers: { "content-type": "application/json" } });
    };
    page.set("Units", "4");
    await page.tap();
    pOn.call = real;
    ok(pOn.drafts().length === 2 && /moved since you read them/.test(page.status()) && !page.retained() && !page.cancelShown(),
      "own yes page: a Send refused as moved queues nothing and keeps nothing to resend: " + page.status());
    await page.tap();
    ok(pOn.drafts().length === 3 && pOn.drafts()[2].decided_by === BY && /Sent[.] It is booked[.]/.test(page.status()),
      "own yes page: the next Send reads it again and books it: " + page.status());

    /* another look claimed his yes first: the line says so, not that it waits */
    let first = true;
    pOn.kv.put = async (k, v) => {
      await put(k, v);
      if (first && k.startsWith("q:")) { first = false; await runDrafter(pOn.desk); pOn.sqlite.exec("UPDATE own_yes SET status='spending' WHERE status='waiting'"); }
    };
    page.set("Units", "6");
    await page.tap();
    pOn.kv.put = put;
    ok(!first && pOn.drafts().length === 4 && /Sent[.] It waits under Approve[.] Another look is booking it now; Approve shows how it ends[.]/.test(page.status()),
      "own yes page: a Send whose yes another look claimed first says it is being booked there: " + page.status());
  } finally { pOn.sqlite.close(); page.dom.window.close(); }
}
