/* test/five-places.mjs: EVERY CUSTOMER ON A TIER, read off their most recent purchase to the nearest tens. Step 2 of the tiers (test/five-tiers.mjs holds the engine).
   Nothing places a customer for him: Salt Admin lists every one with the tier their newest order reads as already chosen, he
   changes any he disagrees with, and ONE entry of the Their % road carries them all to Approve.
   P1. What a customer's orders say (engine/position.mjs placeOf): the newest priced order and the highest they paid in full, off their own orders alone.
   P2. The tier an order starts them on: the nearest to their newest, whatever they paid before it.
   P3. The catalogue's list: the tiers with their 1 unit and how low each can go, highest first; every customer and supplier on the roster once, no partner
       and no resale account; the tier they read as, that order, the highest they paid, their 1 unit now, the one they are on, and who already waits; what a
       lot costs him now. No list on a book without the tiers.
   P4. One entry of many customers, a supplier among them, drafted as one tierset of keys that says each move by its price.
   P5. Each refusal, in its order.
   P6. One customer's % and an Align list go the roads they went.
   P7. The phone may keep the entry for a retry.
   P8. Through the real Desk Worker: one pending draft, a retry lands once, and a customer already waiting is a twin.
   S1. Salt Admin draws the list over Align: each group and its words, each choice made, nothing sent; one whose orders read as no price is left as is.
   S2. A change counts, Leave as is leaves one out, and Send posts one body of exactly the changes.
   S3. A refusal's words stand and nothing is kept; an answer lost is kept and goes again as it stood.
   S4. With every customer on one the list says there is nothing to send, and Align, with nothing to read, is not drawn; a book with no list draws none.
   S5. Approve says the price by name and what it was.
   S6. The account's salt price: the tiers to choose from, what they pay now, would pay and can go to at each size, their last order and the highest
       they paid, and a Send of that one change.
   S7. One on a price already, one waiting, one whose orders read as no price, the other books, a book without the tiers, and a supplier.
   S8. The account opened again after its price moved opens on the one it is on, an unsent choice standing until then; a Send never answered holds the
       choice; a Send answered is read again as waiting; and Approve heads the entry Their price.
   S9. A Send never answered: discarded from its own card, sent again from the account opened again, sent with the list it came in, and in force already.
   S10. A choice on the list whose customer has moved since, and one kept list sent again by the other list's Send.
   S11. A lot that costs more than the prices stand on is said on both pages with the one step up, and so is a higher price they paid before.
   One mutation or more a check: test/five-places.mutations.json. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { richOwnerPage, enter, byAct } from "./maker-act.mjs";

const J = JSON.stringify;
const text = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");

export async function run(ctx) {
  try { await checks(ctx); } catch (e) { ctx.ok(false, "the placing list's checks threw before they ended: " + String((e && e.stack) || e).slice(0, 600)); }
}
async function checks({ ok, pageWork, KV, worker, REPO }) {
  const E = (await import("../engine/pricing.mjs")).default, P = (await import("../engine/position.mjs")).default, RULES = (await import("../engine/rules.mjs")).default;
  const { pricingFromBook } = await import("../engine/book-inputs.mjs");
  const MI = await import("../src/maker-inputs.js"), DR = await import("../src/drafter.js");
  const DAY = "2026-12-23", rule = RULES.TIER_RULE.salt.tiers.place;

  /* ---- P1 ---- */
  const TR = RULES.TIER_RULE.salt, level = (q, goods) => E.tierLevel(TR, q, goods);
  const sale = (customer, date, more) => Object.assign({ customer, qty: 1, total: 120, cash: 120, deliveredQty: 1, delivery: 0, date }, more || {}), paid = (customer, date, total, more) => sale(customer, date, Object.assign({ total, cash: total }, more || {}));
  const reads = (...sales) => { const r = P.placeOf({ sales, code: "ZZ8-AA", product: "salt", least: rule.least, level }), s1 = (x) => (x ? [x.date, x.qty, x.paid, x.level].join(" ") : null); return [r.orders, s1(r.last), s1(r.top)]; };
  const Z = "ZZ8-AA", p1 = {
    none: reads(), one: reads(paid(Z, "2026-12-01", 130)),
    newest: reads(paid(Z, "2026-12-09", 110), paid(Z, "2026-12-01", 150), paid(Z, "2026-12-05", 260, { qty: 2.5 })), sameDay: reads(paid(Z, "2026-12-09", 110), paid(Z, "2026-12-09", 120)),
    owed: reads(paid(Z, "2026-12-01", 130), paid(Z, "2026-12-09", 150, { cash: 100 })), fee: reads(paid(Z, "2026-12-01", 150, { delivery: 20 })), equal: reads(paid(Z, "2026-12-01", 130), paid(Z, "2026-12-04", 130), paid(Z, "2026-12-09", 110)),
    rebate: reads(paid(Z, "2026-12-01", 30)), lowLast: reads(paid(Z, "2026-12-01", 130), paid(Z, "2026-12-09", 30)), written: reads(paid(Z, "2026-12-01", 130), paid(Z, "2026-12-09", 140, { cash: 0, writtenOff: "2026-12-20" })),
    skipped: reads(paid(Z, "2026-12-01", 130), ...[{ cancelled: true }, { rebate: true }, { goodwill: true }, { rewardOf: "z1" }, { oneOff: { why: "x" } }, { coverUnits: 1 }, { product: "oil" }, { customer: "ZZ8-AB" }, { customer: "ZZ8-AA-R" }, { date: null }, { qty: 0 }].map((m) => paid(Z, "2026-12-09", 150, m)))
  };
  ok(J(p1) === J({ none: [0, null, null], one: [1, "2026-12-01 1 130 130", "2026-12-01 1 130 130"], newest: [3, "2026-12-09 1 110 110", "2026-12-01 1 150 150"], sameDay: [2, "2026-12-09 1 120 120", "2026-12-09 1 120 120"],
    owed: [2, "2026-12-09 1 150 150", "2026-12-01 1 130 130"], fee: [1, "2026-12-01 1 150 150", "2026-12-01 1 150 150"], equal: [3, "2026-12-09 1 110 110", "2026-12-04 1 130 130"], rebate: [1, null, null], lowLast: [2, "2026-12-01 1 130 130", "2026-12-01 1 130 130"],
    written: [2, "2026-12-09 1 140 140", "2026-12-01 1 130 130"], skipped: [1, "2026-12-01 1 130 130", "2026-12-01 1 130 130"] }),
    "P1 a customer reads as their newest priced salt order, its delivery apart, and beside it the highest they paid in full; a gift, a one-off, a reward, a cancelled row, another book and another account are not read: " + J(p1));

  /* the frozen book with his two points, invented customers on it, one on a tier already, a partner and a supplier */
  const FX = JSON.parse(readFileSync(new URL("./fixtures/book-1213-salt.json", import.meta.url), "utf8")), pt = (q, price) => ({ q, x: 3, price, from: "2026-12-20", at: "2026-12-20T04:00:00.000Z" });
  FX.MARKET = { salt: { anchors: [pt(0.5, 70), pt(1, 120)], switch: [] } };
  FX.partners = (FX.partners || []).concat("CZ8-PT");
  FX.roster.push("CZ8-PT", "CZ8-AA", "CZ8-AA-R", "CZ8-BB", "CZ8-CC", "CZ8-DD", "CZ8-EE", "CZ8-FF", "SZ8-VN", "CZ8-CC");
  FX.sales.push(paid("CZ8-AA", "2026-12-01", 150), paid("CZ8-AA", "2026-12-20", 104), sale("CZ8-BB", "2026-12-10", { total: 260, cash: 260, qty: 2.5 }), paid("CZ8-CC", "2026-12-11", 30), paid("CZ8-DD", "2026-12-12", 1000, { qty: 12.5 }));
  Object.assign(FX.TIER_OF, { "CZ8-AA": { salt: -0.2 }, "CZ8-BB": { salt: 0.3 }, "CZ8-DD": { salt: "rm150" } });
  const byProduct = pricingFromBook(FX, new Date(DAY + "T04:00:00Z")).byProduct, salt = byProduct.salt;
  const M = { version: "v1", sales: FX.sales, purchases: [{ rid: "pz1", supplier: "CZ8-EE", product: "salt", qty: 1, total: 60, date: "2026-12-01" },
    { rid: "pz2", supplier: "CZ8-FF", product: "oil", qty: 1, total: 60, date: "2026-12-01" }, { rid: "pz3", supplier: "CZ8-FF", product: "salt", qty: 1, total: 60, date: "2026-12-01", cancelled: "2026-12-02" }], loans: [], ledger: [],
    state: { PRODUCTS: { salt: { name: "Salt" }, oil: { name: "Oil" } }, roster: FX.roster, associates: [], partners: FX.partners, TIER_OF: FX.TIER_OF, MARKET: FX.MARKET, PROD_OPENING: { salt: { qty: 0, costPerKg: null }, oil: { qty: 0, costPerKg: null } }, PEOPLE: { departed: [] } },
    pricing: { tierNames: [], byProduct } };
  const at = "2026-12-23T04:00:00.000Z", at2 = "2026-12-23T05:00:00.000Z";
  const body = (tiers, more) => Object.assign({ at, product: "salt", tiers, unit: "band" }, more || {}), to = (o) => Object.fromEntries(Object.keys(o).map((c) => [c, { salt: o[c] }]));

  /* ---- P3 ---- */
  const waiting = P.tierSetEntry({ at: "2026-12-23T03:00:00.000Z", tiers: { "CZ8-BB": { salt: -0.3 } }, unit: "band" });
  const cat = MI.makerInputCatalog(M, {}, [waiting], [], DAY).places, K = E.costStack(salt.inputs.cost), one = (d) => E.quoteAt(1, K, salt.inputs.policy, d), sizes = salt.sizes, pays = (d) => sizes.map((q) => E.quoteAt(q, K, salt.inputs.policy, d));
  const zed = cat ? cat.rows.filter((r) => /Z8-/.test(r.code)) : [], low = (k) => ({ go: E.tierLow(1, K, salt.inputs.policy, k), goP: sizes.map((q) => E.tierLow(q, K, salt.inputs.policy, k)) }), ord = (date, qty, paid1, level1) => ({ date, qty, paid: paid1, level: level1 });
  const bare = JSON.parse(J(M)); delete bare.pricing.byProduct.salt.inputs.policy.tierRule.tiers;
  const people = [...new Set(FX.roster)].filter((c) => !/-R$/.test(c) && !FX.partners.includes(c)), read = (c) => (zed.find((r) => r.code === c) || {}).to;
  ok(read("CZ8-AA") === "rm100" && read("CZ8-BB") === "rm110" && read("CZ8-CC") === null && read("CZ8-DD") === "rm120" && read("CZ8-FF") === rule.start && read("CZ8-EE") === rule.supplier && read("SZ8-VN") === rule.supplier,
    "P2 the newest order names the tier, 104 the 100 one whatever was paid before it; no order starts at 130, a supplier at 100, and one whose orders read as no price is given none: " + J(zed.map((r) => [r.code, r.to])));
  ok(cat && cat.unit === "band" && cat.base === 60 && cat.lot === +E.tierLot(K).toFixed(2) && J(cat.list) === J([["rm150", 90, "Expat"], ["rm140", 80, "One-Time"], ["rm130", 70, "New"], ["rm120", 60, "Regular"], ["rm110", 50, "Associate"], ["rm100", 40, "Supplier, Friends and Family"], ["rm90", 30, "Loyal"]]
      .map(([k, over, who]) => ({ k, name: String(60 + over), over, who, one: one(k), p: pays(k), ...low(k) }))) && J(cat.sizes) === J(sizes) && sizes.length > 6
    && cat.rows.length === people.length && J(cat.rows.map((r) => r.code)) === J(people.slice().sort())
    && J(zed) === J([{ code: "CZ8-AA", to: "rm100", orders: 2, last: ord("2026-12-20", 1, 104, 104), top: ord("2026-12-01", 1, 150, 150), now: one(-0.2), p: pays(-0.2) }, { code: "CZ8-BB", to: "rm110", orders: 1, last: ord("2026-12-10", 2.5, 260, 113.45), top: ord("2026-12-10", 2.5, 260, 113.45), now: one(0.3), p: pays(0.3), waiting: true },
      { code: "CZ8-CC", to: null, orders: 1, last: null, top: null, now: one(0), p: pays(0) }, { code: "CZ8-DD", to: "rm120", orders: 1, last: ord("2026-12-12", 12.5, 1000, 120), top: ord("2026-12-12", 12.5, 1000, 120), now: one("rm150"), p: pays("rm150"), on: "rm150" },
      { code: "CZ8-EE", to: "rm100", orders: 0, last: null, top: null, now: one(0), p: pays(0) }, { code: "CZ8-FF", to: "rm130", orders: 0, last: null, top: null, now: one(0), p: pays(0) }, { code: "SZ8-VN", to: "rm100", orders: 0, last: null, top: null, now: one(0), p: pays(0) }])
    && MI.makerInputCatalog(bare, {}, [], [], DAY).places === null,
    "P3 the catalogue lists the tiers with their 1 unit and how low each can go, highest first, and each of " + (cat && cat.rows.length) + " customers and suppliers once, with the order they read off, what they pay now at each size and the price they are on; no partner, no resale account; a lot of another book or a cancelled one makes nobody a supplier; none on a book without the tiers: " + J([cat && cat.list, zed]).slice(0, 1200));

  /* ---- P4 ---- */
  const five = to({ "CZ8-AA": "rm100", "CZ8-CC": "rm120", "CZ8-DD": "rm130", "SZ8-VN": "rm90", "CZ8-EE": "rm150" });
  const sent = MI.makerTierSet(body(five), M, []), dr = sent.entry ? DR.draftRow(sent.entry, M) : {};
  ok(sent.entry && !sent.error && sent.entry.type === "TIER" && sent.entry.party === null && sent.entry.at === at && J(sent.entry.payload) === J({ mode: "tierset", tiers: Object.fromEntries(Object.keys(five).sort().map((c) => [c, five[c]])), unit: "band" })
    && !dr.skip && dr.collection === "tierset" && J(dr.row.tiers["SZ8-VN"]) === J({ salt: "rm90" }) && J(dr.flags) === J(["CZ8-AA's Salt moves from 20% off to 100.", "CZ8-DD's Salt moves from 150 to 130."])
    && /^Sets their % for 5 customers: CZ8-AA Salt 100, CZ8-CC Salt 120, CZ8-DD Salt 130, CZ8-EE Salt 150, SZ8-VN Salt 90\./.test(dr.reasoning),
    "P4 one entry places five, a supplier among them, and the drafter holds the keys and says each move by its price: " + J([sent.error, dr.skip, dr.flags, dr.reasoning]));

  /* ---- P5 ---- */
  const err = (b, m = M, pending = []) => { const r = MI.makerTierSet(b, m, pending); return r.error ? r.error + (r.twin ? " [twin]" : "") : null; };
  const ok1 = to({ "CZ8-AA": "rm100" }), big = {}; for (let i = 0; i < 201; i++) big["CZ" + i + "-QQ"] = { salt: "rm130" };
  const refusals = [err(body(ok1, { note: "x" })), err(body(ok1, { at: "now" })), err(body(ok1), Object.assign({}, M, { state: null })), err(body(ok1, { product: "oil" })), err(body(ok1), bare), err(body(big)), err(body(ok1, { unit: "pct" })),
    err(body(to({ "CZ8-AA-R": "rm100" }))), err(body(to({ "CZ8-PT": "rm100" }))), err(body(to({ "CZ9-NO": "rm100" }))), err(body(to({ "CZ8-AA": "partner" }))), err(body({ "CZ8-AA": { salt: "rm100" }, "CZ8-CC": { salt: -0.2 } })), err(body({ "CZ8-AA": { salt: "rm100", oil: "rm100" } })),
    err(body(to({ "CZ8-BB": "rm130" })), M, [waiting])];
  const who = "Choose customers on the roster, not a resale account or a partner.", shape = "Each customer goes on one of the prices listed.", none5 = "This book does not hold the prices.";
  ok(J(refusals) === J(["A placing input carries only its timestamp, book, customers and unit.", "A placing input needs its canonical request timestamp.", "The Desk mirror is being seeded.", none5, none5, "Send 1 to 200 customers.",
    "This Salt Admin page is out of date and sends the old unit for a %. Reload Salt Admin and send it again.", who, who, who, shape, shape, shape, "CZ8-BB's price is already waiting under Approve. Decide that one first. [twin]"])
    && err(body(to({ "CZ8-BB": "rm130" }), { at: waiting.at }), M, [waiting]) === null,
    "P5 each refusal in its order, and an entry is never its own twin: " + J(refusals));

  /* ---- P6 ---- */
  const single = MI.makerTierSet({ at, code: "CZ8-DD", product: "salt", tier: -0.05, unit: "band" }, M, []);
  ok(single.entry && J(single.entry.payload.tiers) === J({ "CZ8-DD": { salt: -0.05 } }) && err({ at, code: "CZ8-DD", product: "salt", tier: "rm100", unit: "band" }) === "Choose a % from -100% to +100% (-1 to 1), or clear it."
    && /^CZ8-AA's reading has moved|^This book has no last order/.test(err(body({ "CZ8-AA": { salt: 0.9 } })) || ""),
    "P6 a % for one customer takes them off a price as it always set one, and a list of %s is still Align's: " + J([single.error, err({ at, code: "CZ8-DD", product: "salt", tier: "rm100", unit: "band" }), err(body({ "CZ8-AA": { salt: 0.9 } }))]));

  /* ---- P7 ---- */
  const path = "/all/maker/inputs/tier-set";
  ok(P.vaultPendingOk({ path, body: body(five) }) && !P.vaultPendingOk({ path, body: body(to({ "CZ8-AA": "a name" })) }), "P7 the phone may keep a placing list for a retry, and never a word that is no price on it");

  /* ---- P8 ---- */
  {
    const { DatabaseSync } = await import("node:sqlite"), db = new DatabaseSync(":memory:");
    try {
      for (const file of readdirSync(join(REPO, "migrations")).filter((f) => /^[0-9]+_.*[.]sql$/.test(f)).sort()) db.exec(readFileSync(join(REPO, "migrations", file), "utf8"));
      const d1 = { batch(statements) { db.exec("BEGIN IMMEDIATE"); try { const r = statements.map((s) => s.run()); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } },
        prepare(sql) { const st = db.prepare(sql), bound = (a) => ({ run() { return { meta: { changes: Number(st.run(...a).changes) } }; }, first() { return st.get(...a) || null; }, all() { return { results: st.all(...a) }; } }); return Object.assign(bound([]), { bind: (...a) => bound(a) }); } };
      for (const [k, v] of Object.entries({ ...M.state, PRICING: M.pricing })) db.prepare("INSERT OR REPLACE INTO state(key,doc) VALUES (?,?)").run(k, J(v));
      db.prepare("INSERT OR REPLACE INTO snapshot(one,v,stamped) VALUES (1,'places-fixture',NULL)").run();
      const key = "counter-maker-test-key-0123456789abcdef", env = { COUNTER_MAKER_KEY: key, SALT_QUEUE: new KV(), SALT_LEDGER: d1 };
      const call = async (b) => { const r = await worker.fetch(new Request("https://desk.test/_internal/maker/inputs/tier-set", { method: "POST", headers: { "X-Counter-Maker-Key": key }, body: J(b) }), env, { waitUntil() {} }); return [r.status, await r.json().catch(() => null)]; };
      const drafts = () => db.prepare("SELECT id,collection,status,row FROM draft").all();
      const first = await call(body(five)), n1 = drafts(), again = await call(body(five)), n2 = drafts().length, twin = await call(body(to({ "CZ8-AA": "rm130" }), { at: at2 })), bad = await call(body(to({ "CZ8-BB": "gold" }), { at: at2 })), n3 = drafts().length;
      ok(first[0] === 200 && first[1].ok === true && n1.length === 1 && n1[0].collection === "tierset" && n1[0].status === "pending" && J(JSON.parse(n1[0].row).tiers["CZ8-EE"]) === J({ salt: "rm150" }) && again[0] === 200 && again[1].queued === false && n2 === 1
        && twin[0] === 409 && twin[1].twin === true && bad[0] === 400 && n3 === 1,
        "P8 through the real Desk Worker the list lands as ONE pending draft, a retry under its stamp lands once, a customer already waiting answers 409 and a word that is no price 400, neither drafting: " + J([first, n1.length, again, n2, twin, bad, n3]));
    } finally { db.close(); }
  }

  /* ---- SALT ADMIN ---- */
  const list = [[90, "Expat", 90, 150, 605, 75, 125, 485], [80, "One-Time", 80, 140, 565, 70, 115, 445], [70, "New", 75, 130, 525, 65, 105, 405], [60, "Regular", 70, 120, 485, 60, 95, 365], [50, "Associate", 65, 110, 445, 50, 85, 325], [40, "Supplier, Friends and Family", 60, 100, 405, 45, 75, 285], [30, "Loyal", 55, 90, 375, 40, 65, 245]]
    .map(([over, who, ...p]) => ({ k: "rm" + (60 + over), name: String(60 + over), over, who, one: p[1], p: p.slice(0, 3), go: p[4], goP: p.slice(3) }));
  const row = (code, reads1, orders, now, more) => { const at1 = reads1 && orders ? { date: "2026-12-07", qty: 1, paid: +reads1.slice(2), level: +reads1.slice(2) } : null; return Object.assign({ code, to: reads1, orders, last: at1, top: at1, now, p: [now / 2, now, now * 4.25] }, more || {}); };
  const rows = () => [row("CX1-ZED", "rm100", 8, 110), row("CX2-ZED", "rm130", 1, 130), row("CX3-ZED", "rm130", 0, 120), row("CX4-ZED", "rm120", 4, 150, { on: "rm150" }), row("CX5-ZED", "rm130", 6, 130, { on: "rm130" }), row("CX6-ZED", "rm120", 3, 120, { waiting: true }), row("CX8-ZED", null, 2, 120), row("SX7-ZED", "rm100", 0, 120)];
  const alignRows = [{ code: "CX2-ZED", state: "move", cur: 30, to: 10, date: "2026-12-07", qty: 1, paid: 125, old: false }];
  const state = { market: { day: "2026-12-22", k: 0, on: true, why: "Median 120 at 1 unit.", dynamic: { one: 120, f: 1, centre: 120, lo: 110, hi: 130 } }, marketSizes: [0.5, 1], marketPoints: [{ q: 1, price: 120, from: "2026-12-20" }], marketWaiting: [],
    align: { from: "2026-11-29", unit: "band", rows: alignRows }, places: { unit: "band", base: 60, lot: 36, sizes: [0.5, 1, 5], list, rows: rows() } };
  const open = async (o = {}) => { const p = await richOwnerPage({ pageWork, bare: true, inputsAnswer: (j) => { Object.assign(j.catalog, JSON.parse(J(state))); return j; }, ...o }); await p.work.quiet(); enter(p.d, "shop", "market"); await p.work.quiet(); return p; };
  const box = (p) => p.d.querySelector("#makerMarket [data-places]"), sel = (p, c) => [...box(p).querySelectorAll('select[data-act="market.place"]')].find((s) => s.getAttribute("data-key") === c);
  const seen = (p) => [...box(p).querySelectorAll("[data-places-group]")].map((g) => [g.getAttribute("data-places-group"), text(g.querySelector(".amb-settings__head")),
    [...g.querySelectorAll("[data-places-row]")].map((r) => [text(r.querySelector(".amb-setting__name")), r.querySelector("select") ? r.querySelector("select").value : text(r.querySelector(".amb-setting__value"))])]);
  const count = (p) => text(box(p).querySelector("[data-places-count]")), answer = (p) => text(box(p).querySelector(".aanswer")), posts = (p) => p.posts.filter((x) => x.route === path), kept = (p) => p.w.localStorage.getItem("saltMakerPending:" + path);
  const choose = async (p, c, v) => { const s = sel(p, c); s.value = v; s.dispatchEvent(new p.w.Event("change", { bubbles: true })); await p.work.quiet(); }, send = async (p) => { await p.click(byAct(p.d, "market.place-send")); await p.work.quiet(); };

  /* ---- S1 ---- */
  const a = await open(), g = box(a) ? seen(a) : [], al = a.d.querySelector("#makerMarket [data-align]");
  ok(!!box(a) && text(box(a).querySelector("h3")) === "Every customer\u2019s price" && J([...box(a).querySelectorAll("[data-places-ones] .amb-setting")].map((r) => [text(r.querySelector(".amb-setting__name")), text(r.querySelector(".amb-setting__value"))]))
      === J([["150, +90 Expat", "125"], ["140, +80 One-Time", "115"], ["130, +70 New", "105"], ["120, +60 Regular", "95"], ["110, +50 Associate", "85"], ["100, +40 Supplier, Friends and Family", "75"], ["90, +30 Loyal", "65"]])
    && text(box(a).querySelector("[data-places-ones] .amb-settings__head")) === "1 unit, and how low each can go now" && !box(a).querySelector("[data-places-over]")
    && J(g) === J([["rm130", "130, 2", [["CX2-ZED Last 130 for 1 unit, 07 Dec 2026. 130 now", "rm130"], ["CX3-ZED No orders. 120 now", "rm130"]]], ["rm100", "100, 2", [["CX1-ZED Last 100 for 1 unit, 07 Dec 2026. 110 now", "rm100"], ["SX7-ZED No orders. 120 now", "rm100"]]],
      ["none", "No price read, 1", [["CX8-ZED No order reads as a price. 120 now", ""]]], ["on", "Set already, 2", [["CX4-ZED Last 120 for 1 unit, 07 Dec 2026. 150 now. Last order reads as 120", "rm150"], ["CX5-ZED Last 130 for 1 unit, 07 Dec 2026. 130 now", "rm130"]]],
      ["wait", "Waiting under Approve", [["CX6-ZED Last 120 for 1 unit, 07 Dec 2026. 120 now", "Waiting"]]]])
    && count(a) === "4 customers to send. At 1 unit 2 would pay less than now, 1 more and 1 the same." && posts(a).length === 0 && !!al && !!(box(a).compareDocumentPosition(al) & 4) && [...sel(a, "CX2-ZED").options].map((o) => o.text).join() === "150,140,130,120,110,100,90,Leave as is" && [...sel(a, "CX5-ZED").options].length === 7
    && sel(a, "CX1-ZED").getAttribute("aria-label") === "CX1-ZED, price" && [...box(a).querySelectorAll("[data-places-row] .acode")].every((n) => n.getAttribute("data-who") === n.textContent),
    "S1 Shop > Market lists every customer under the price their last order reads as, already chosen, over the prices and how low each can go, those on one apart on the one he chose, over Align, and sends nothing: " + J([g, box(a) && count(a), posts(a).length]));

  /* ---- S2 ---- */
  await choose(a, "CX2-ZED", "rm150"); const c1 = count(a); await choose(a, "CX3-ZED", ""); const c2 = count(a); await choose(a, "CX5-ZED", "rm100"); const c3 = count(a); await choose(a, "CX4-ZED", "rm120"); await choose(a, "CX4-ZED", "rm150"); const c4 = count(a);
  const r0 = a.reads.filter((r) => r === "/all/maker/inputs").length;
  await send(a); const b = posts(a)[0] && posts(a)[0].body, said = answer(a), r1 = a.reads.filter((r) => r === "/all/maker/inputs").length;
  ok(J([c1, c2, c3, c4]) === J([[4, 2, 2, 0], [3, 2, 1, 0], [4, 3, 1, 0], [4, 3, 1, 0]].map(([n, l, m, s]) => n + " customers to send. At 1 unit " + l + " would pay less than now, " + m + " more and " + s + " the same.")) && posts(a).length === 1 && b && J(Object.keys(b).sort()) === J(["at", "product", "tiers", "unit"]) && b.product === "salt" && b.unit === "band"
    && J(Object.fromEntries(Object.keys(b.tiers).sort().map((c) => [c, b.tiers[c]]))) === J(to({ "CX1-ZED": "rm100", "CX2-ZED": "rm150", "CX5-ZED": "rm100", "SX7-ZED": "rm100" })) && said === "Sent as one entry for 4 customers. Their price changes once you approve it, under Approve." && r1 === r0 + 1 && kept(a) === null
    && sel(a, "CX2-ZED").value === "rm130" && sel(a, "CX3-ZED").value === "",
    "S2 a change counts, Leave as is leaves one out, and one Send posts exactly the changes and reads the list again: " + J([c1, c2, c3, c4, b, said, r1 - r0]));

  /* ---- S3 ---- */
  const twinSay = "CX1-ZED's price is already waiting under Approve. Decide that one first.";
  const t = await open({ extra: (route) => (route === path ? { refuse: twinSay, status: 409, detail: { twin: true } } : undefined) });
  await send(t); const refused = [answer(t), kept(t), posts(t).length];
  const l = await open(); l.fail.add(path); await send(l); const lost = [answer(l), !!kept(l), posts(l).length];
  l.fail.delete(path); await choose(l, "CX1-ZED", "rm120"); await send(l); const back = [answer(l), kept(l), posts(l).length, J(posts(l)[0].body) === J((posts(l)[1] || {}).body)];
  const old = { at: "2026-12-22T01:00:00.000Z", product: "salt", tiers: to({ "CX2-ZED": "rm150" }), unit: "band" }, m = await open({ retained: [["saltMakerPending:" + path, J({ path, body: old })]] });
  await send(m); const kept1 = [answer(m), kept(m), posts(m).length, J((posts(m)[0] || {}).body) === J(old)];
  ok(J(kept1) === J(["Sent the list kept from before, as one entry for 1 customer. Their price changes once you approve it, under Approve.", null, 1, true]) && J(refused) === J([twinSay, null, 1]) && J(lost) === J(["Not sent. Check the connection and try again.", true, 1]) && J(back) === J(["Sent the list kept from before, as one entry for 4 customers. Their price changes once you approve it, under Approve.", null, 2, true]),
    "S3 a refusal's own words stand with nothing kept, and a list never answered is kept and goes again as it stood, on this page and after the page is opened again: " + J([refused, lost, back, kept1]));

  /* ---- S4 ---- */
  state.places.rows = rows().map((r) => { delete r.waiting; return Object.assign(r, { on: r.to || "rm120" }); }); state.align.rows = [];
  const s = await open(), all = [count(s), seen(s).map((x) => x[0]), !!s.d.querySelector("#makerMarket [data-align]")]; await send(s); const nothing = [answer(s), posts(s).length];
  state.places = null; const n = await open();
  ok(J(all) === J(["Nothing to send.", ["on"], false]) && J(nothing) === J(["Nothing to send.", 0]) && !box(n) && !!n.d.querySelector("#makerMarket [data-market-scale]"),
    "S4 with every customer on one there is nothing to send and no Align under it, and a book with no list draws none: " + J([all, nothing, !!box(n)]));

  /* ---- S5 ---- */
  const card = { id: "2026-12-22T01:00:00.000Z", status: "pending", collection: "tierset", party: "CX1-ZED", entry: { type: "TIER", party: "CX1-ZED", date: "2026-12-22" }, row: { tiers: { "CX1-ZED": { salt: "rm100" } }, unit: "band" }, flags: ["CX1-ZED's Salt moves from 20% off to 100."], reasoning: "Sets their % for 1 customer: CX1-ZED Salt 100." };
  const ap = await richOwnerPage({ pageWork, bare: true, review: (j) => ({ ...j, orders: [], drafts: [JSON.parse(J(card))], queue: [], trips: [], sameDay: [], rows: [] }) });
  await ap.work.quiet(); byAct(ap.d, "nav.orders").click(); await ap.work.quiet(); byAct(ap.d, "part.orders.approve").click(); await ap.work.quiet();
  const cd = ap.d.querySelector('[data-maker-card="draft:' + card.id + '"]'), line = cd && text(cd.querySelector(".aptier"));
  ok(line === "Salt 100, was \u221220%" && text(byAct(cd, "draft.approve")) === "Approve 100", "S5 Approve says the price by name and the % it was: " + J([line, text(byAct(cd, "draft.approve"))]));

  /* ---- S6 ---- */
  /* one page for every account check from here on: what the Desk answers is set, the account read again and opened again */
  const live = { row: null, lot: 36, drift: ["CX1-ZED"] };
  const v = await richOwnerPage({ pageWork, bare: true, probe: true, inputsAnswer: (j) => ({ ...j, catalog: { ...j.catalog, products: [{ product: "salt", drift: true, saleReady: true, driftMin: -100, driftMax: 100, driftUnit: "band" }, { product: "oil", drift: true, saleReady: true, driftMin: -30, driftMax: 30, driftUnit: "pct" }],
    driftCustomers: live.drift, partners: [], partnerWaiting: [], driftCards: [{ code: "CX1-ZED", product: "salt", held: true, value: -0.1, current: -0.1, suggest: null, why: "" }], places: { unit: "band", base: 60, lot: live.lot, sizes: [0.5, 1, 5], list, rows: live.row ? [live.row] : [] } } }) });
  await v.work.quiet(); enter(v.d, "customers", "accounts"); await v.work.quiet();
  const reopen = async (stale) => { if (stale) v.w.__owner("partyRead=null"); const c = [...v.d.querySelectorAll("#rlist [data-u]")].find((x) => text(x.querySelector(".acode")) === "CX1-ZED"); v.d.querySelectorAll("#aopen .oacct").forEach((x) => x.remove()); c.querySelector('[data-act="acct.open"]').click(); await v.work.quiet(); await v.work.quiet(); };
  const acct = async (rowOf, o = {}) => { live.row = rowOf; live.lot = o.lot || 36; live.drift = o.drift || ["CX1-ZED"]; await reopen(true); return v; };
  const pct = (u) => u.d.querySelector("#aopen .apct"), table = (u) => [...pct(u).querySelectorAll(".apct__table tr")].map((r) => [...r.children].map(text).join(" | ")), lines = (u) => [...pct(u).querySelectorAll(".apct__list .amb-setting")].map(text), pickOf = (u) => byAct(pct(u), "acct.place", "CX1-ZED"), sendOf = (u) => byAct(pct(u), "acct.place.send", "CX1-ZED");
  const LINE = ["150 for 1 unit, +90 (Expat)", "140 for 1 unit, +80 (One-Time)", "130 for 1 unit, +70 (New)", "120 for 1 unit, +60 (Regular)", "110 for 1 unit, +50 (Associate)", "100 for 1 unit, +40 (Supplier, Friends and Family)", "90 for 1 unit, +30 (Loyal)"];
  const foots = (u) => [...pct(u).querySelectorAll(".apct__list .amb-settings__foot")].map(text), under = (u) => text(pct(u).querySelector(".apct__prev .amb-settings__foot"));
  const COST = "Your unsold lots cost 36 a unit now, on the higher side. Can go to keeps the same margin over that, never under the Floor. Only you see it.", FREE = "No price is set for them yet, so theirs moves with the day.", WAITS = "A change of theirs waits under Approve.";
  const u1 = await acct(row("CX1-ZED", "rm100", 8, 110));
  const first = { head: text(pct(u1).querySelector("h2")), lines: lines(u1), foot: foots(u1), options: [...pickOf(u1).options].map((o) => o.text), value: pickOf(u1).value, table: table(u1), under: under(u1), send: text(sendOf(u1)), slider: !!pct(u1).querySelector("input[type=range]") };
  pickOf(u1).value = "rm120"; pickOf(u1).dispatchEvent(new u1.w.Event("change", { bubbles: true })); await u1.work.quiet();
  const moved = [text(sendOf(u1)), table(u1).join(" / "), lines(u1)[1], posts(u1).length]; await u1.click(sendOf(u1)); await u1.work.quiet();
  const went = posts(u1).map((x) => [x.body.product, x.body.tiers, x.body.unit, /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(x.body.at)]);
  ok(J(first) === J({ head: "Their price", lines: ["Price, 1 unit110", "Can go to75", "Last priced order100 for 1 unit, 07 Dec 2026"], foot: [COST, FREE], options: LINE, value: "rm100",
    table: ["Units | Now | Set to | Can go to", "0.5 | 55 | 60 | 45", "1 | 110 | 100 | 75", "5 | 467.50 | 405 | 285"], under: "Set to holds until you change it. Now moves with the day.", send: "Send 100", slider: false })
    && J(moved) === J(["Send 120", "Units | Now | Set to | Can go to / 0.5 | 55 | 70 | 60 / 1 | 110 | 120 | 95 / 5 | 467.50 | 485 | 365", "Can go to95", 0]) && J(went) === J([["salt", { "CX1-ZED": { salt: "rm120" } }, "band", true]]),
    "S6 the account's salt price is a dropdown of the tiers, open on the one their last order reads as, with what they pay now, would pay and can go to at each size, and Send posts that one change: " + J([first, moved, went]));

  /* ---- S7 ---- */
  const u2 = await acct(row("CX1-ZED", "rm100", 8, 130, { on: "rm130" })), on = [lines(u2).slice(0, 2), pickOf(u2).value, table(u2).slice(0, 3), sendOf(u2).disabled, foots(u2), under(u2)];
  byAct(pct(u2), "acct.pct.book", "oil").click(); await u2.work.quiet(); const oil = [!!pct(u2).querySelector("input[type=range]"), pickOf(u2) == null]; byAct(pct(u2), "acct.pct.book", "salt").click(); await u2.work.quiet();
  const u3 = await acct(row("CX1-ZED", "rm100", 8, 130, { waiting: true })), wait = [pickOf(u3) == null, sendOf(u3) == null, foots(u3), table(u3)[0], lines(u3)[1]];
  const u4 = await acct(null), slider = [text(pct(u4).querySelector("h2")), !!pct(u4).querySelector("input[type=range]")];
  const u5 = await acct(row("CX1-ZED", "rm100", 0, 120), { drift: [] }), vendor = [pickOf(u5) && pickOf(u5).value, pct(u5) && pct(u5).querySelectorAll('[data-act="acct.pct.book"]').length];
  const u6 = await acct(row("CX1-ZED", null, 2, 120)), none = [pickOf(u6).value, pickOf(u6).options[0].text, lines(u6), table(u6)[0], text(sendOf(u6)), sendOf(u6).disabled, under(u6)], had6 = posts(u6).length; await u6.click(sendOf(u6)); await u6.work.quiet(); none.push(posts(u6).length - had6);
  ok(J(on) === J([["Price, 1 unit130", "Can go to105"], "rm130", ["Units | Now | Can go to", "0.5 | 65 | 65", "1 | 130 | 105"], true, [COST], "Their price holds until you change it, and never goes under cost."])
    && J(wait) === J([true, true, [COST, WAITS], "Units | Now | Can go to", "Can go to75"]) && J(oil) === J([true, true]) && J(slider) === J(["Their %", true]) && J(vendor) === J(["rm100", 1])
    && J(none) === J(["", "Choose a price", ["Price, 1 unit120", "Can go toChoose a price"], "Units | Now", "Send", true, "Today\u2019s prices. They move with the day.", 0]),
    "S7 one already on a price opens on it with nothing to send, one waiting is read only, one whose orders read as no price is chosen for by him, oil keeps its %, a book with no list keeps the slider, and a supplier has the dropdown on salt alone: " + J([on, wait, oil, slider, vendor, none]));

  /* ---- S8 ---- */
  {
  live.row = row("CX1-ZED", "rm120", 4, 120); const n8 = posts(v).length;
  const pickNow = async (k) => { pickOf(v).value = k; pickOf(v).dispatchEvent(new v.w.Event("change", { bubbles: true })); await v.work.quiet(); }, says = () => text(pct(v).querySelector(".apct__answer"));
  await reopen(true); const o1 = pickOf(v).value; await pickNow("rm150"); await reopen(true); const o2 = pickOf(v).value;
  live.row = row("CX1-ZED", "rm120", 4, 100, { on: "rm100" }); await reopen(true); const o3 = [pickOf(v).value, sendOf(v).disabled];
  await pickNow("rm130"); v.fail.add(path); await v.click(sendOf(v)); await v.work.quiet(); const lost1 = says(); await pickNow("rm150"); const held1 = [pickOf(v).value, text(sendOf(v)), says()];
  v.fail.delete(path); live.row = row("CX1-ZED", "rm120", 4, 100, { on: "rm100", waiting: true }); await v.click(sendOf(v)); await v.work.quiet(); const both = posts(v).slice(n8).map((x) => x.body.tiers["CX1-ZED"].salt);
  await reopen(false); const after = [pickOf(v) == null, foots(v).pop()];
  const heads = [v.w.__owner("entryWord({type:'TIER',payload:{mode:'tierset',tiers:{'CX1-ZED':{salt:'new'}}}})"), v.w.__owner("entryWord({type:'TIER',payload:{mode:'tierset',tiers:{'CX1-ZED':{salt:0.1}}}})")];
  ok(J([o1, o2, o3]) === J(["rm120", "rm150", ["rm100", true]]) && lost1 === "Not sent. Check the connection and try again." && J(held1) === J(["rm130", "Send 130", "The last Send, 130, is not answered yet. Send it again or discard it first."])
    && J(both) === J(["rm130", "rm130"]) && J(after) === J([true, "A change of theirs waits under Approve."]) && J(heads) === J(["Their price", "Their %"]),
    "S8 opened again the account stands on the price it is on, his unsent choice kept until that moved, a Send never answered holds the choice, one answered reads as waiting, and Approve heads it Their price: " + J([o1, o2, o3, lost1, held1, both, after, heads]));

  /* ---- S9 ---- */
  const slot = "saltMakerPending:" + path, had = () => posts(v).length, last = () => posts(v)[posts(v).length - 1].body, fresh = async (r, saved) => { v.w.localStorage.removeItem(slot); if (saved) v.w.localStorage.setItem(slot, J({ path, body: saved })); live.row = r; await reopen(true); };
  await fresh(row("CX1-ZED", "rm120", 4, 120)); await pickNow("rm130"); v.fail.add(path); await v.click(sendOf(v)); await v.work.quiet(); v.fail.delete(path); v.w.localStorage.removeItem(slot);
  await pickNow("rm150"); await v.click(sendOf(v)); await v.work.quiet(); const elsewhere = last().tiers["CX1-ZED"].salt;
  await pickNow("rm130"); await pickNow("rm150"); const n0 = had(); await v.click(sendOf(v)); await v.work.quiet(); const twice = [had() - n0, says()];
  await fresh(row("CX1-ZED", "rm100", 8, 120)); await pickNow("rm130"); v.fail.add(path); await v.click(sendOf(v)); await v.work.quiet(); v.fail.delete(path); const first9 = last();
  await reopen(true); const onIt = [pickOf(v).value, text(sendOf(v))]; await v.click(sendOf(v)); await v.work.quiet(); const again9 = [J(last()) === J(first9), v.w.localStorage.getItem(slot), says()];
  const pair = { at: "2026-12-22T01:00:00.000Z", product: "salt", tiers: to({ "CX1-ZED": "rm130", "CX2-ZED": "rm100" }), unit: "band" };
  await fresh(row("CX1-ZED", "rm100", 8, 120), pair); await v.click(sendOf(v)); await v.work.quiet(); const whole = [J(last()) === J(pair), says()];
  await fresh(row("CX1-ZED", "rm100", 8, 130, { on: "rm130" }), { ...pair, tiers: to({ "CX1-ZED": "rm130" }) }); const inForce = v.w.localStorage.getItem(slot); await pickNow("rm100"); await v.click(sendOf(v)); await v.work.quiet(); const free = [inForce, last().tiers["CX1-ZED"].salt];
  await fresh(row("CX1-ZED", "rm100", 8, 130, { on: "rm130" }), pair); const shared = !!v.w.localStorage.getItem(slot);
  ok(elsewhere === "rm150" && J(twice) === J([0, "Sent. Their price changes once you approve it."]) && J(onIt) === J(["rm130", "Send 130"]) && J(again9) === J([true, null, "Sent. Their price changes once you approve it."]) && J(whole) === J([true, "Sent the list kept from before, as one entry for 2 customers. Their prices change once you approve it."])
    && J(free) === J([null, "rm100"]) && shared,
    "S9 a Send never answered and discarded from its own card is not sent by the open page, one kept goes as it stood from the account opened again, with the list it came in, and one already in force is let go: " + J([elsewhere, twice, onIt, again9, whole, free, shared]));

  /* ---- S10 ---- */
  state.places = { unit: "band", base: 60, lot: 36, sizes: [0.5, 1, 5], list, rows: rows() }; state.align.rows = alignRows;
  const y = await open({ probe: true }); await choose(y, "CX1-ZED", "rm150"); await choose(y, "CX2-ZED", "rm120"); state.places.rows = rows().map((r) => (r.code === "CX1-ZED" ? Object.assign(r, { on: "rm130" }) : r));
  y.w.__owner("loadMarket()"); await y.work.quiet(); const moved = [sel(y, "CX1-ZED").value, sel(y, "CX2-ZED").value];
  const z = await open({ retained: [[slot, J({ path, body: { ...pair, tiers: to({ "CX2-ZED": "rm100" }) } })]] }); const tick = z.d.querySelector('#makerMarket [data-act="market.align-pick"]'); tick.checked = true; tick.dispatchEvent(new z.w.Event("change", { bubbles: true }));
  await z.click(byAct(z.d, "market.align-send")); await z.work.quiet(); const cross = [text(z.d.querySelector("#makerMarket [data-align] .aanswer")), z.d.querySelector('#makerMarket [data-act="market.align-pick"]').checked];
  ok(J(moved) === J(["rm130", "rm120"]) && J(cross) === J(["Sent the list kept from before, as one entry for 1 customer. Their price changes once you approve it, under Approve.", true]),
    "S10 a choice on the list falls away once what it was made against moved, and a prices list Align sends again is said as prices, his tick kept: " + J([moved, cross]));

  /* ---- S11 ---- */
  state.places.lot = 64.5; const x11 = await open(), said11 = text(box(x11).querySelector("[data-places-over]")); state.places.lot = 60; const y11 = await open(), at60 = !!box(y11).querySelector("[data-places-over]");
  const tall = { date: "2026-10-02", qty: 1, paid: 126, level: 126 }, foot11 = async (r1, o) => foots(await acct(r1, o)).slice(1);
  const u11 = await acct(row("CX1-ZED", "rm120", 4, 120, { on: "rm120", top: tall })), top11 = [lines(u11)[3], foots(u11).slice(1)];
  const cost11 = await foot11(row("CX1-ZED", "rm120", 4, 120, { on: "rm120" }), { lot: 64.5 }), ends = [await foot11(row("CX1-ZED", "rm150", 4, 150, { on: "rm150" }), { lot: 64.5 }), await foot11(row("CX1-ZED", "rm120", 4, 120, { on: "rm120", top: Object.assign({}, tall, { level: 124 }) })), await foot11(row("CX1-ZED", "rm120", 4, 120, { on: "rm120" }))];
  ok(said11 === "Your unsold lots cost 64.50 a unit now, on the higher side, over the 60 these prices stand on. Go up a step where they will take it." && !at60 && J(top11) === J(["Highest paid126 as 1 unit, 02 Oct 2026", ["They have paid more before. The next step up to try is 130."]])
    && J(cost11) === J(["Your unsold lots now cost more than the 60 these prices stand on. One step up is 130."]) && J(ends) === J([[], [], []]),
    "S11 a lot over 60 is said on the list and the account with the one step up, a higher price they paid before is offered as the next step, and nothing is said at the top tier or for a sum that is no step: " + J([said11, at60, top11, cost11, ends]));
  }
}
