/* A NEW CUSTOMER IS BOOKED BY THE SEND THAT FILES THEM.
 *
 * Salt Admin's New customer reads the entry first (POST /all/maker/inputs/add-id/reading: the roster row the Desk would make, writing nothing,
 * the vault untouched), puts the row on the Book it now? sheet, and Send and book sends it with his yes. The Desk reads it again on the vault's
 * road (src/worker.js handleVaultInput) and refuses a digest that moved before the pair is written; an equal one is filed once the pair is
 * committed and spent by the pass that drafts the row (his Send's own, or the minute's after a cut), through the hand road, so the approval asks
 * the publish that binds their account. Only a customer: a vendor, an associate or a customer an associate's link brought waits under Approve.
 * The entry stays the vault's exact form (verifiedVaultRegistration), so his yes is tied to it by its vault receipt (src/own-yes.js ownedBy).
 *
 * The API checks run the real Counter bridge and the real Desk Worker on an in-memory D1 (test/maker-trades.mjs world, the vault on the pair
 * store as test/maker-registration.mjs seeds it); the page checks run the real Salt Admin page over them with the vault open on the page
 * (test/maker-addid-drift.mjs's harness). Its mutations: ./own-yes-addid.mutations.json. */
import { webcrypto } from "node:crypto";
import { JSDOM } from "jsdom";
import { world } from "./maker-trades.mjs";
import { answerSheets, wakeForms, tile } from "./maker-act.mjs";
import { landingPage } from "../stmt/page.js";
import { contentKey, wrapKey } from "../tools/stmt-crypto.mjs";
import worker, { spendOwnYes, recoverVaultInputs } from "../src/worker.js";
import { readVaultRegistrations } from "../src/vault-pair.js";

const J = JSON.stringify, HEX = /^[0-9a-f]{64}$/, BY = "preapproved by Counter Admin";
const ctx = { waitUntil() {} };
const AT = (n) => "2099-10-06T02:00:" + String(n).padStart(2, "0") + ".000Z";
const seal = (text) => ({ v: 1, salt: Buffer.alloc(16, 1).toString("base64"),
  iv: Buffer.alloc(12, 2).toString("base64"), ct: Buffer.from(text.padEnd(16, ".")).toString("base64") });

function pairWorld() {
  const wd = world();
  wd.desk.VAULT_STORE = "pair";
  wd.sqlite.prepare("INSERT INTO vault_pair(one,revision,names,places,updated) VALUES (1,1,?,?,?)")
    .run(J(seal("base-names")), null, "2099-10-01T00:00:00.000Z");
  return wd;
}
const on = (wd) => wd.sqlite.exec("UPDATE own_yes_mode SET mode='on' WHERE one=1");
const revision = (wd) => wd.sqlite.prepare("SELECT revision FROM vault_pair WHERE one=1").get().revision;
const count = (wd, table) => wd.sqlite.prepare("SELECT COUNT(*) AS n FROM " + table).get().n;
const yeses = (wd) => wd.sqlite.prepare("SELECT * FROM own_yes ORDER BY id").all();
const written = (wd) => [revision(wd), count(wd, "vault_receipt"), count(wd, "vault_outbox"), count(wd, "draft"), count(wd, "own_yes"), count(wd, "maker_request")];
const call = async (wd, path, body) => { const r = await wd.call(path, body); return { status: r.status, body: await r.json() }; };
/* a New customer's body as the page sends it: the names envelope is the pair's own, at the pair's revision as it stands */
const person = (wd, n, code, patch = {}) => { const vault = seal("encrypted-" + code + "-" + n);
  return { at: AT(n), code, kind: "customer", parent: null, tiers: null, vault, pair: { expectedRevision: revision(wd), names: vault, places: null }, ...patch }; };
const draftOf = (wd, id) => wd.drafts().find((d) => d.id === id);

export async function run({ ok, pageWork }) {
  /* ---- the switch off: as before ---- */
  const off = pairWorld();
  try {
    const before = J(written(off));
    const read = await call(off, "/all/maker/inputs/add-id/reading", person(off, 1, "CX7-ADA"));
    ok(read.status === 200 && read.body.off === true && read.body.switched === "off" && !read.body.reading && J(written(off)) === before,
      "new customer own yes: a reading with the switch off says so and writes nothing, the vault untouched: " + J(read.body) + " " + J(written(off)));
    const sent = await call(off, "/all/maker/inputs/add-id", { ...person(off, 2, "CX7-BEA"), yes: "a".repeat(64) });
    const d = draftOf(off, AT(2));
    ok(sent.status === 200 && d && d.status === "pending" && !d.decided_by && yeses(off).length === 0 && revision(off) === 2,
      "new customer own yes: a Send carrying a yes with the switch off files the customer and waits under Approve, filing no yes: " + J(sent.body));
  } finally { off.sqlite.close(); }

  /* ---- the switch on: read, then Send and book ---- */
  const wd = pairWorld();
  try {
    on(wd);
    const before = J(written(wd));
    const body = person(wd, 3, "CX7-CAL");
    const read = await call(wd, "/all/maker/inputs/add-id/reading", body);
    const r0 = read.body.reading && read.body.reading[0];
    ok(read.status === 200 && Array.isArray(read.body.reading) && read.body.reading.length === 1 && r0.collection === "roster"
      && r0.row.code === "CX7-CAL" && r0.row.kind === "customer" && /^Registers CX7-CAL as a customer/.test(r0.reasoning) && HEX.test(read.body.hash),
      "new customer own yes: a reading is the roster row the Desk would book, its words and a digest: " + J(read.body).slice(0, 300));
    ok(J(written(wd)) === before,
      "new customer own yes: a reading writes no vault revision, receipt or outbox, and drafts, files and claims nothing: " + J(written(wd)));

    /* out of the scope: a vendor, an associate's customer, a customer an associate's link brought */
    for (const [what, patch] of [["a vendor", { kind: "supplier", code: "SX7-DEN" }], ["an associate who resells", { kind: "reseller", code: "AX7-ELA" }],
      ["a customer an associate's link brought", { introducer: "AX1-ZED" }], ["a customer with a parent", { parent: "CX1-PAR" }]]) {
      const r = await call(wd, "/all/maker/inputs/add-id/reading", { ...person(wd, 4, "CX7-FAY"), ...patch });
      ok(r.status === 200 && r.body.off === true && !r.body.reading && J(written(wd)) === before,
        "new customer own yes: " + what + " is not read for a yes, so its Send goes as before: " + J(r.body));
    }
    const vend = await call(wd, "/all/maker/inputs/add-id", { ...person(wd, 5, "SX7-GUS"), kind: "supplier", yes: read.body.hash });
    ok(vend.status === 400 && J(written(wd)) === before,
      "new customer own yes: a vendor's Send carrying a yes is refused by its builder before the vault is written: " + J(vend.body));

    /* what he read moved before his Send: refused, nothing written */
    const moved = await call(wd, "/all/maker/inputs/add-id", { ...body, yes: "c".repeat(64) });
    ok(moved.status === 409 && moved.body.differs === true && /moved since you read them/.test(moved.body.error) && J(written(wd)) === before,
      "new customer own yes: a Send whose yes is not the digest is refused as moved, the vault, the outbox and the queue untouched: " + J(moved.body).slice(0, 200) + " " + J(written(wd)));

    /* Send and book */
    const sent = await call(wd, "/all/maker/inputs/add-id", { ...body, yes: read.body.hash });
    const d = draftOf(wd, AT(3)), y = yeses(wd);
    ok(sent.status === 200 && sent.body.status === "approved" && !sent.body.own && d && d.status === "approved" && d.decided_by === BY,
      "new customer own yes: Send and book files the customer and books the row at once, as " + BY + ": " + J(sent.body) + " " + (d && d.decided_by));
    ok(y.length === 1 && y[0].id === AT(3) && y[0].status === "applied" && y[0].tapped_by === "Counter Admin" && revision(wd) === 2
      && wd.sqlite.prepare("SELECT request_fingerprint FROM vault_receipt WHERE id=?").get(AT(3)).request_fingerprint === y[0].request,
      "new customer own yes: his yes is filed under the vault receipt's request, once, and spent: " + J(y));
    ok(J(d.entry) === J(wd.sqlite.prepare("SELECT entry FROM vault_outbox WHERE id=?").get(AT(3)) && JSON.parse(wd.sqlite.prepare("SELECT entry FROM vault_outbox WHERE id=?").get(AT(3)).entry)) && !("makerRequest" in d.entry),
      "new customer own yes: the entry stays the vault's own, carrying no request of its own");
    const regs = await readVaultRegistrations(wd.desk.SALT_LEDGER);
    ok(regs.some((g) => g.code === "CX7-CAL" && g.status === "approved"),
      "new customer own yes: the booked customer reads as an approved, receipt- and outbox-matched registration, so a first purchase may follow: " + J(regs));

    /* the answer lost: the page sends the same request again, with no yes; it replays, booked once */
    const again = await call(wd, "/all/maker/inputs/add-id", body);
    ok(again.status === 200 && again.body.replay === true && again.body.status === "approved" && count(wd, "draft") === 1 && yeses(wd)[0].status === "applied",
      "new customer own yes: a resend of the same request replays it as booked, once: " + J(again.body));

    /* a reading of a request already sent is not read again: the page sends it as it stands */
    const reread = await call(wd, "/all/maker/inputs/add-id/reading", body);
    ok(reread.status === 200 && reread.body.off === true && !reread.body.replay && !reread.body.reading && count(wd, "draft") === 1,
      "new customer own yes: a reading of a request already sent answers off and replays nothing: " + J(reread.body));

    /* his yes filed, its row drafted, but no pass spent it (the isolate lost after the queue): the page's resend of the same request books it */
    const lostBody = person(wd, 8, "CX7-JON");
    const lostRead = await call(wd, "/all/maker/inputs/add-id/reading", lostBody);
    const put = wd.kv.put;
    let hold = true;
    wd.kv.put = async (k, v) => { await put(k, v); if (hold && k.startsWith("q:")) { hold = false; wd.sqlite.exec("UPDATE own_yes SET status='spending' WHERE status='waiting'"); } };
    const lostSent = await call(wd, "/all/maker/inputs/add-id", { ...lostBody, yes: lostRead.body.hash });
    wd.kv.put = put;
    const heldDraft = draftOf(wd, AT(8));
    wd.sqlite.exec("UPDATE own_yes SET status='waiting' WHERE status='spending'");
    const resent = await call(wd, "/all/maker/inputs/add-id", lostBody);
    ok(!hold && lostSent.status === 200 && heldDraft && heldDraft.status === "pending" && resent.body.replay === true
      && draftOf(wd, AT(8)).status === "approved" && draftOf(wd, AT(8)).decided_by === BY && resent.body.status === "approved",
      "new customer own yes: a yes filed and left unspent is spent by the page's resend of the same request: " + J([lostSent.body, resent.body]));

    /* a customer sent with no yes (the page's Not yet, or the switch read off) waits under Approve and says nothing of a yes */
    const nYes = yeses(wd).length, plain = await call(wd, "/all/maker/inputs/add-id", person(wd, 6, "CX7-HAL"));
    ok(plain.status === 200 && draftOf(wd, AT(6)).status === "pending" && !("status" in plain.body) && yeses(wd).length === nYes,
      "new customer own yes: a Send with no yes waits under Approve as before: " + J(plain.body));

    /* a yes whose request is not its vault receipt's is void, and the row waits */
    wd.sqlite.prepare("INSERT INTO own_yes (id,request,hash,status,tapped_by,at) VALUES (?1,?2,?3,'waiting','Counter Admin',?4)")
      .run(AT(6), "b".repeat(64), read.body.hash, new Date().toISOString());
    const spent = await spendOwnYes(wd.desk, ctx, "b".repeat(64));
    ok(spent && spent.status === "void" && /another entry's/.test(spent.why) && draftOf(wd, AT(6)).status === "pending",
      "new customer own yes: a yes filed under another request than the row's vault receipt books nothing: " + J(spent));

    /* idea 6a: a Send made under his admin code files his yes under it, and the row is booked as preapproved by it */
    const deskCall = async (p, b) => { const r = await worker.fetch(new Request("https://desk.test/_internal/maker/inputs/add-id" + p, { method: "POST",
      headers: { "X-Counter-Maker-Key": wd.desk.COUNTER_MAKER_KEY, "X-Counter-Maker-By": "AX9-ZZZ", "content-type": "application/json" }, body: J(b) }), wd.desk, ctx);
      return { status: r.status, body: await r.json() }; };
    const coded = person(wd, 9, "CX7-KIT"), codedRead = await deskCall("/reading", coded);
    const codedSent = await deskCall("", { ...coded, yes: codedRead.body.hash });
    const codedYes = yeses(wd).find((x) => x.id === AT(9)) || {};
    ok(codedRead.status === 200 && codedSent.status === 200 && codedSent.body.status === "approved" && codedYes.tapped_by === "AX9-ZZZ"
      && draftOf(wd, AT(9)).decided_by === "preapproved by AX9-ZZZ",
      "new customer own yes: a Send made under his admin code files his yes under it and books the row as preapproved by it: " + J([codedSent.body, codedYes.tapped_by, draftOf(wd, AT(9)) && draftOf(wd, AT(9)).decided_by]));
  } finally { wd.sqlite.close(); }

  /* ---- a cut after the pair was written: the minute's recovery drafts the row and spends his yes ---- */
  const cut = pairWorld();
  try {
    on(cut);
    const body = person(cut, 7, "CX7-IVY");
    const read = await call(cut, "/all/maker/inputs/add-id/reading", body);
    /* the queue write after the pair is committed fails once, as a lost isolate would leave it */
    const put = cut.kv.put;
    let once = true;
    cut.kv.put = async (k, v) => { if (once && k.startsWith("q:")) { once = false; throw new Error("fixture: cut after the pair was written"); } return put(k, v); };
    let threw = null, sent = null;
    try { sent = await cut.call("/all/maker/inputs/add-id", { ...body, yes: read.body.hash }); } catch (e) { threw = e; }
    cut.kv.put = put;
    const filed = yeses(cut);
    ok(!once && (threw || (sent && !sent.ok)) && revision(cut) === 2 && count(cut, "draft") === 0 && filed.length === 1 && filed[0].status === "waiting"
      && cut.sqlite.prepare("SELECT state FROM vault_outbox WHERE id=?").get(AT(7)).state === "pending",
      "new customer own yes: cut after the pair was written, the yes is filed and the entry waits in the outbox: " + J(filed));
    let told = 0;
    await recoverVaultInputs(cut.desk, undefined, null, { waitUntil() { told++; } });
    const d = draftOf(cut, AT(7));
    ok(d && d.status === "approved" && d.decided_by === BY && yeses(cut)[0].status === "applied",
      "new customer own yes: the minute's recovery drafts the row and books it by the yes filed at Send: " + J(d && [d.status, d.decided_by]));
    ok(told > 0, "new customer own yes: that approval is given the recovery's own context, so what it starts (the tell here; the publish too where dispatch is set up) is waited on: " + told);

    /* the minute's pass drafts the row after the pair is committed and before his yes is filed: the Send's own spend after its recovery books it */
    const race = person(cut, 10, "CX7-LEO"), raceRead = await call(cut, "/all/maker/inputs/add-id/reading", race);
    const db = cut.desk.SALT_LEDGER, prep = db.prepare, batch = db.batch;
    let raced = false, raceSent = null;
    db.prepare = (sql) => { const st = prep.call(db, sql); if (/INTO own_yes/.test(sql)) { const b = st.bind; st.bind = (...a) => Object.assign(b(...a), { ownYes: true }); } return st; };
    db.batch = async (list) => { if (!raced && list.some((st) => st && st.ownYes)) { raced = true; await recoverVaultInputs(cut.desk, undefined, null, ctx); } return batch.call(db, list); };
    try { raceSent = await call(cut, "/all/maker/inputs/add-id", { ...race, yes: raceRead.body.hash }); } finally { db.prepare = prep; db.batch = batch; }
    const rd = draftOf(cut, AT(10)), ry = yeses(cut).find((x) => x.id === AT(10)) || {};
    ok(raced && raceSent.status === 200 && raceSent.body.status === "approved" && rd && rd.status === "approved" && rd.decided_by === BY && ry.status === "applied",
      "new customer own yes: a row the minute's pass drafted before his yes was filed is booked by his Send's own spend: " + J([raced, raceSent && raceSent.body, rd && rd.status, ry.status]));
  } finally { cut.sqlite.close(); }

  /* ---- off the pair store a new customer is never read for a yes: the page sends as before ---- */
  const plainStore = world();
  try {
    on(plainStore);
    const r = await call(plainStore, "/all/maker/inputs/add-id/reading", { at: AT(11), code: "CX7-MAY", kind: "customer", parent: null, tiers: null, vault: seal("encrypted-CX7-MAY") });
    ok(r.status === 200 && r.body.off === true && !r.body.reading && count(plainStore, "draft") === 0,
      "new customer own yes: off the pair store a new customer's reading answers off, so the Send goes as before: " + J(r.body));
  } finally { plainStore.sqlite.close(); }

  /* ---- the page ---- */
  const page = await customerPage(pageWork);
  try {
    page.answer(true);
    await page.send("Zara Walkin");
    const read = page.sent.find((s) => s.path === "/all/maker/inputs/add-id/reading"), send = page.sent.find((s) => s.path === "/all/maker/inputs/add-id");
    ok(read && send && page.sent.indexOf(read) < page.sent.indexOf(send) && page.asked.length === 1 && /^Book it now[?]/.test(page.asked[0])
      && /Registers C[A-Z0-9-]+ as a customer/.test(page.asked[0]) && /Send and book/.test(page.asked[0]),
      "new customer own yes page: Send reads the new customer first and puts the row the Desk will book on a sheet: " + J(page.asked));
    ok(send && HEX.test(send.body.yes) && send.body.yes === read.answer.hash && J(Object.keys(read.body).sort()) === J(Object.keys(send.body).filter((k) => k !== "yes").sort()),
      "new customer own yes page: Send and book sends the entry it read, with the digest it was answered as its yes: " + J(read && read.answer).slice(0, 160));
    const d = page.wd.drafts().at(-1);
    ok(d && d.status === "approved" && d.decided_by === BY && /^Sent[.] C[A-Z0-9-]+ is booked, and can be chosen already[.]/.test(page.status()),
      "new customer own yes page: the customer is booked at once and the line says so: " + page.status() + " " + J(send && send.answer));

    /* Not yet sends nothing and writes nothing */
    page.answer(false);
    const n = page.wd.drafts().length, rev = revision(page.wd);
    await page.send("Moss Second");
    ok(page.wd.drafts().length === n && revision(page.wd) === rev && page.sent.at(-1).path === "/all/maker/inputs/add-id/reading" && /Not sent[.] Nothing was recorded[.]/.test(page.status()),
      "new customer own yes page: Not yet files nothing, the vault untouched: " + page.status());

    /* a vendor is sent at once, read for nothing, and waits under Approve */
    page.answer(true);
    const asked = page.asked.length, sentBefore = page.sent.length;
    await page.send("Quill Vendor", "supplier");
    const vendorSent = page.sent.slice(sentBefore);
    ok(page.asked.length === asked && vendorSent.length === 1 && vendorSent[0].path === "/all/maker/inputs/add-id" && !("yes" in vendorSent[0].body)
      && page.wd.drafts().at(-1).status === "pending" && /waits under Approve/.test(page.status()),
      "new customer own yes page: a vendor is sent at once, read for nothing, and waits under Approve: " + page.status());
  } finally { page.close(); }
}

/* the New customer form on the real Salt Admin page over the real Counter bridge and Desk, the vault on the pair store and open on the page */
async function customerPage(pageWork) {
  const pass = "invented-addid-own-pass";
  const wd = world();
  wd.desk.VAULT_STORE = "pair";
  on(wd);
  const sealed = async (value) => {
    const salt = webcrypto.getRandomValues(new Uint8Array(16)), iv = webcrypto.getRandomValues(new Uint8Array(12));
    const base = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
    const aes = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    const ct = await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(J(value)));
    return { v: 1, salt: Buffer.from(salt).toString("base64"), iv: Buffer.from(iv).toString("base64"), ct: Buffer.from(ct).toString("base64") };
  };
  wd.sqlite.prepare("INSERT INTO vault_pair(one,revision,names,places,updated) VALUES (1,1,?,?,?)")
    .run(J(await sealed({ "CX1-ZED": "Invented Party (Pudu)" })), J(await sealed({ _base: { addr: "Invented base", lat: 3.1, lng: 101.7 } })), "2099-10-01T00:00:00.000Z");
  const sent = [], asked = [];
  let answer = true, work = null;
  const adminOpen = { ok: true, byMaster: true, session: "", wrapMaster: await wrapKey("fixture-master", await contentKey("4".repeat(64), "addid-own")) };
  const dom = new JSDOM(landingPage("", "addid-own-nonce", { master: "fixture-master", accounts: [] }), {
    url: "https://counter.test/all", runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(win) {
      Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true });
      win.TextEncoder = TextEncoder; win.TextDecoder = TextDecoder; win.scrollTo = () => {};
      win.fetch = async (path, init = {}) => {
        const p = String(path);
        if (p.startsWith("/all/maker/") && p !== "/all/maker/review" && p !== "/all/maker/hours") {
          const input = init.body ? JSON.parse(init.body) : undefined;
          const r = await wd.call(p, input);
          if (input && p.startsWith("/all/maker/inputs")) sent.push({ path: p, body: input, answer: await r.clone().json() });
          return r;
        }
        const data = p === "/open" ? adminOpen : p === "/all/sheet" ? { ok: true, accounts: [] }
          : p === "/all/maker/review" ? { ok: true, orders: [], drafts: wd.drafts(), refused: [] }
          : p === "/all/maker/hours" ? { ok: true, config: null, status: { open: true, source: "default" } }
          : { ok: true, accounts: [], orders: [], drafts: [], refs: [], tiers: [] };
        return new Response(J(data), { status: 200, headers: { "content-type": "application/json" } });
      };
      if (pageWork) work = pageWork(win);
    }
  });
  answerSheets(dom.window, asked, () => answer);
  const doc = dom.window.document;
  const waitFor = async (predicate) => { for (let i = 0; i < 300 && !predicate(); i++) await new Promise((r) => setTimeout(r, 10)); return predicate(); };
  await wakeForms(doc, work || undefined);
  await waitFor(() => [...doc.querySelectorAll("#makerInputs .maker-input h3")].some((h) => h.textContent === "New customer"));
  const section = [...doc.querySelectorAll("#makerInputs .maker-input")].find((s) => s.querySelector("h3")?.textContent === "New customer");
  const status = () => [...section.querySelectorAll('[role="status"]')].at(-1).textContent;
  doc.querySelector('[data-act="vault.unlock"]').click();
  doc.getElementById("vaultPass").value = pass;
  doc.getElementById("vaultGo").click();
  await waitFor(() => /open on this phone/.test(section.textContent));
  const fields = section.querySelectorAll("input:not([type=radio])");
  const submit = [...section.querySelectorAll("button")].find((b) => b.textContent === "Add the customer");
  const send = async (name, kind = "customer") => {
    tile(section, "Role", kind);
    fields[0].value = name; fields[1].value = "";
    const n = sent.length, was = status();
    submit.click();
    if (work) await work.quiet();
    await waitFor(() => sent.length > n && status() !== was && !/Locking/.test(status()));
    if (work) await work.quiet();
    await waitFor(() => !/Locking/.test(status()));
  };
  return { wd, sent, asked, send, status, answer: (v) => { answer = v; }, close: () => { dom.window.close(); wd.sqlite.close(); } };
}
