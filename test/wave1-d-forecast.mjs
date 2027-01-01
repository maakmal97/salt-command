/* test/wave1-d-forecast.mjs: WAVE 1 W1-D OF THE DESK'S DATA (the plan "Desk data, Wave 1: the build plan").
 * EACH WEEK'S FORECAST KEPT, AND LATER SCORED. The day's export keeps, on the first run of each Kuala Lumpur week, what the Desk forecast for each
 * book (ledger/forecast-log.json); MEASURE_ENGINE.forecastScore scores it against the units then ordered, and rebuilds a week it does not hold.
 * Each check is red under its own mutation (test/wave1-d-forecast.mutations.json):
 *   D1  forecastSnapshot is restockFor(p)'s own forecast for every book, and leaves PROD as it found it
 *   D2  forecastLog keeps a week once, never twice, never rewrites an entry, keeps it only for the day measured, and writes one row a line
 *   D3  a late first export keeps `on` a day later, and its score reads the seven days after it
 *   D4  forecastScore: ordered units over (on, on + 7], no cancelled or rebate order, a week scored only once its seventh day has passed,
 *       over is plus, nothing ordered gives no percentage, the average off and the lean
 *   D5  backcast reads no order dated on or after its Monday
 *   D6  a kept week always replaces a rebuilt one
 *   D7  the day's export keeps the week and makes the extract again before it sends FORECAST_LOG; a second run that week keeps nothing; a
 *       fault in the log is one line in the steps and the export still answers ok
 *   D8  the Book takes FORECAST and FORECAST_LOG as derived documents, and the load carries them apart from the book
 *   D9  makerWeek carries the score and today's forecast; Salt Admin draws a line a book with the Rebuilt chip
 *   D10 Fable's review: a Worker that refuses the forecast documents costs one step line, never the export (M1); a log that will not read
 *       is left as it is (M2); the seed hash and the readcheck leave both documents out (L2)
 * The codes are invented (rule 2 allows codes); every figure is invented. */
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import MEASURE_ENGINE from "../engine/measure.mjs";
import { forecastLog, forecastKept, mondayOf } from "../tools/forecast-log.mjs";
import { makerWeek } from "../src/maker-inputs.js";
import { richOwnerPage, byAct } from "./maker-act.mjs";

const J = JSON.stringify;
const M = MEASURE_ENGINE;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const TODAY = "2026-12-18";   /* a Friday: last week is the week of 07 Dec, scored from Tuesday 15 Dec */
const sale = (date, qty, extra) => ({ customer: "CA4-DAM", date, qty, total: qty * 100, cash: 0, product: "salt", ...extra });

export async function run({ ok, pageWork }) {
  const guarded = async (name, body) => { try { await body(); } catch (e) { ok(false, "block " + name + " stopped on an error: " + (e && e.stack)); } };

  await guarded("D1", async () => {
    const { openMaster } = await import("../tools/payload.mjs");
    const { forecastSnapshot } = await import("../tools/book.mjs");
    const { w } = await openMaster();
    try {
      const before = w.eval("PROD"), snap = forecastSnapshot(w), after = w.eval("PROD");
      const direct = JSON.parse(w.eval("(function(){var o={},keep=PROD;try{PROD_IDS.forEach(function(p){PROD=p;recompute();var rs=restockFor(p);o[p]=rs&&!rs.empty?{d7:rs.forecast.d7.run,use7:rs.forecast.d7.use,use28:rs.forecast.d28.use,base:rs.base}:null;});}finally{PROD=keep;recompute();}return JSON.stringify(o);})()"));
      const same = Object.keys(direct).every((p) => (direct[p] === null ? snap.books[p] === null
        : snap.books[p] && snap.books[p].d7 === direct[p].d7 && snap.books[p].use7 === direct[p].use7 && snap.books[p].use28 === direct[p].use28 && snap.books[p].base === direct[p].base));
      ok(same && Object.keys(snap.books).length === Object.keys(direct).length && before === after && /^\d{4}-\d{2}-\d{2}$/.test(snap.today),
        "D1 the snapshot is restockFor's own forecast for every book, and PROD is put back: " + J([Object.keys(snap.books), before, after]));
    } finally { w.close(); }
  });

  const root = mkdtempSync(join(tmpdir(), "salt-forecast-"));
  try {
    await guarded("D2", async () => {
      const file = join(root, "d2.json"), F = (day) => ({ today: day, books: { salt: { d7: 20, use7: 22, base: 3 }, oil: null } });
      const a = forecastLog(file, F("2026-12-21"), "2026-12-21", 7), first = readFileSync(file, "utf8");
      const b = forecastLog(file, { today: "2026-12-23", books: { salt: { d7: 99, use7: 99 } } }, "2026-12-23", 8), same = readFileSync(file, "utf8");
      const c = forecastLog(file, F("2026-12-27"), "2026-12-28", 9);
      const d = forecastLog(file, F("2026-12-28"), "2026-12-28", 10), text = readFileSync(file, "utf8"), kept = forecastKept(file);
      ok(a.kept && !b.kept && first === same && !c.kept && d.kept && kept.length === 2 && kept[0].week === "2026-12-21" && kept[0].books.salt.use7 === 22 && !("oil" in kept[0].books)
        && text.split("\n").length === 5 && text.split("\n").slice(1, 3).every((l) => /^\{"week":/.test(l)) && mondayOf("2026-12-27") === "2026-12-21",
        "D2 a week is kept once, never rewritten, only for the day measured, a book with no forecast left out, one row a line: " + J([a, b, c, d, text]));
    });

    await guarded("D3", async () => {
      const file = join(root, "d3.json");
      const k = forecastLog(file, { today: "2026-12-08", books: { salt: { use7: 10 } } }, "2026-12-08", 1);
      const sales = [sale("2026-12-08", 5), sale("2026-12-09", 4), sale("2026-12-15", 3), sale("2026-12-16", 7)];
      const r = M.forecastScore(forecastKept(file), sales, TODAY).books.salt.rows[0];
      ok(k.kept && k.week === "2026-12-07" && r.week === "2026-12-07" && r.on === "2026-12-08" && r.kind === "kept" && r.actual === 7,
        "D3 a Tuesday's first export keeps the week of its Monday on its own day, and is scored over the seven days after that day: " + J([k, r]));
    });
  } finally { rmSync(root, { recursive: true, force: true }); }

  await guarded("D4", async () => {
    const log = [{ week: "2026-12-07", on: "2026-12-07", books: { salt: { use7: 10 } } }, { week: "2026-11-30", on: "2026-11-30", books: { salt: { use7: 8 } } },
      { week: "2026-12-14", on: "2026-12-14", books: { salt: { use7: 9 } } }];
    const sales = [sale("2026-12-07", 50), sale("2026-12-08", 4), sale("2026-12-14", 4), sale("2026-12-15", 9), sale("2026-12-10", 3, { cancelled: true }),
      sale("2026-12-11", 3, { rebate: true }), sale("2026-12-12", 3, { product: "oil" }), sale("2026-12-13", 3, { total: 0 })];
    const s = M.forecastScore(log, sales, TODAY, { books: ["salt"] }).books.salt;
    const kept = s.rows.filter((r) => r.kind === "kept");
    ok(kept.length === 2 && kept[0].week === "2026-12-07" && kept[0].actual === 8 && kept[0].err === 2 && kept[0].pct === 25 && kept[1].actual === 50 && kept[1].pct === -84
      && !s.rows.some((r) => r.week === "2026-12-14") && s.last.week === "2026-12-07",
      "D4 ordered units over the seven days after the day measured, no cancelled, rebate, other book or free order, over is plus, the week to date not scored: " + J(s.rows));
    const monday = M.forecastScore(log.slice(0, 1), sales, "2026-12-14", { books: ["salt"] }).books.salt.rows.find((r) => r.week === "2026-12-07");
    ok(!monday || monday.kind !== "kept", "D4 a week is not scored on the day its seventh day falls (that day's orders are still coming): " + J(monday));
    const z = M.forecastScore([{ week: "2026-12-07", on: "2026-12-07", books: { salt: { use7: 5 } } }], [], TODAY, { weeks: 1 }).books.salt;
    const two = M.forecastScore(log.slice(0, 2), sales, TODAY, { weeks: 2 }).books.salt;
    ok(z.rows[0].pct === null && z.mape === null && two.mape === Math.round((25 + 84) / 2) && two.bias === Math.round((25 - 84) / 2),
      "D4 nothing ordered gives no percentage and no average; the average off and the lean are the percentages' own: " + J([z, two.mape, two.bias]));
  });

  await guarded("D5", async () => {
    const sales = [];
    for (let d = 1; d <= 30; d++) sales.push(sale("2026-11-" + String(d).padStart(2, "0"), 2));
    const a = M.backcast(sales, ["2026-11-30"], ["salt"]), b = M.backcast(sales.concat([sale("2026-11-30", 400), sale("2026-12-01", 400)]), ["2026-11-30"], ["salt"]);
    ok(a["2026-11-30"].salt && a["2026-11-30"].salt.use7 > 0 && J(a) === J(b),
      "D5 a rebuilt week reads only the orders dated before its Monday: " + J([a, b]));
  });

  await guarded("D6", async () => {
    const sales = [];
    for (let d = 1; d <= 30; d++) sales.push(sale("2026-11-" + String(d).padStart(2, "0"), 2));
    sales.push(sale("2026-12-02", 6));
    const noneAll = M.forecastScore([], sales, TODAY, { books: ["salt"] }).books.salt, none = noneAll.rows.find((r) => r.week === "2026-11-30");
    const one = M.forecastScore([{ week: "2026-11-30", on: "2026-11-30", books: { salt: { use7: 3 } } }], sales, TODAY, { books: ["salt"] }).books.salt;
    const row = one.rows.find((r) => r.week === "2026-11-30");
    ok(none.kind === "rebuilt" && row.kind === "kept" && row.forecast === 3 && one.rows.filter((r) => r.week === "2026-11-30").length === 1 && one.rows.length === noneAll.rows.length && one.rows.filter((r) => r.kind === "rebuilt").length === noneAll.rows.length - 1,
      "D6 a kept week replaces the rebuilt one, once, and the rest are rebuilt: " + J([none, row, one.rows.map((r) => r.kind)]));
  });

  await guarded("D7", async () => {
    const { exportBook } = await import("../tools/book-export.mjs");
    const root2 = mkdtempSync(join(tmpdir(), "salt-forecast-export-"));
    try {
      mkdirSync(join(root2, "ledger"), { recursive: true });
      const posted = [], ran = [];
      const fetchImpl = async (url, init) => {
        const p = new URL(url).pathname;
        if (p === "/book/compact") return Response.json({ ok: true, compacted: 0, closed: 0 });
        if (p === "/book/ledger") return Response.json({ ok: true, rev: 5, tapped: [], book: { sales: [], purchases: [] }, derived: {} });
        if (p === "/book/derived") { posted.push(JSON.parse(init.body).derived); return Response.json({ ok: true, changed: 1 }); }
        return Response.json({ ok: false, error: "no" }, { status: 404 });
      };
      /* the extract as ledger.mjs writes it: today's forecast, and the weeks the file keeps */
      let throwOn = 0, fday = "2026-12-21";
      const run = (cmd) => {
        ran.push(cmd);
        if (cmd !== "ledger.mjs") return "";
        if (throwOn && ran.filter((x) => x === "ledger.mjs").length === throwOn) { const e = new Error("the extract failed with figures 12.5 in it"); e.code = "E_FAIL"; throw e; }
        writeFileSync(join(root2, "ledger", "ledger.json"), J({ v: "v1", ledger: { PRICING: { v: "x" }, FORECAST: { today: fday, books: { salt: { d7: 20, use7: 22 } } },   /* book-read-ok: a fake workspace in a temp folder */
          FORECAST_LOG: { weeks: forecastKept(join(root2, "ledger", "forecast-log.json")) } } }));
        return "";
      };
      const go = (over) => exportBook({ base: "https://salt.test", env: { SALT_BOOK_KEY: "bk" }, root: root2, day: true, fetchImpl, run, now: new Date("2026-12-20T17:00:00.000Z"), tries: 1, wait: 0, ...over });
      const a = await go(), ranA = ran.filter((x) => x === "ledger.mjs").length;
      const b = await go(), ranB = ran.filter((x) => x === "ledger.mjs").length - ranA;
      const plain = await exportBook({ base: "https://salt.test", env: { SALT_BOOK_KEY: "bk" }, root: root2, fetchImpl, run, now: new Date("2026-12-27T17:00:00.000Z"), tries: 1, wait: 0 });
      ok(a.ok && ranA === 2 && !("FORECAST" in posted[0]) && posted[1].FORECAST_LOG.weeks.length === 1 && posted[1].FORECAST_LOG.weeks[0].week === "2026-12-21" && posted[1].FORECAST.today === "2026-12-21"
        && a.steps.some((s) => /kept the forecast for the week of 2026-12-21/.test(s)) && b.ok && ranB === 1 && b.steps.some((s) => /forecast log is as it was/.test(s))
        && plain.ok && !plain.steps.some((s) => /forecast log|kept the forecast/.test(s)) && forecastKept(join(root2, "ledger", "forecast-log.json")).length === 1,
        "D7 the day's export keeps the week, makes the extract again and sends the log; a second run that week and a run not the day's keep nothing: " + J([a.steps, b.steps, plain.steps]));
      rmSync(join(root2, "ledger", "forecast-log.json"), { force: true }); throwOn = ran.filter((x) => x === "ledger.mjs").length + 2; fday = "2026-12-28";
      const c = await go({ now: new Date("2026-12-27T17:00:00.000Z") });
      ok(c.ok && c.steps.some((s) => /forecast log was not kept \(E_FAIL\); the export goes on/.test(s)) && !c.steps.join().includes("12.5"),
        "D7 a fault in the log step is one line with no figure in it, and the export still answers ok: " + J(c));
    } finally { rmSync(root2, { recursive: true, force: true }); }
  });

  await guarded("D8", async () => {
    const { Book } = await import("../src/book.js");
    const { objectState } = await import("./orderbook-harness.mjs");
    const { frozenBook } = await import("./frozen.mjs");
    const { payload } = await import("../tools/book-load.mjs");
    const b = new Book(objectState(), {});
    const call = async (path, body) => (await b.fetch(new Request("https://book" + path, body === undefined ? undefined : { method: "POST", body: J(body) }))).json();
    const fb = frozenBook(); fb.roster.push("ZZ1-AAA");
    await call("/load", { rev: "r", book: fb, pricing: { v: "v1", floors: {} }, derived: { STOCK: { today: "2026-12-18", books: {} } }, v: "v1", stamped: "x" });
    const at = await call("/at");
    const docs = { FORECAST: { today: "2026-12-18", books: { salt: { use7: 4 } } }, FORECAST_LOG: { weeks: [{ week: "2026-12-07", on: "2026-12-07", books: { salt: { use7: 3 } } }] } };
    const r = await call("/derived", { derived: docs, forRev: at.rev }), rd = await call("/read");
    const root3 = mkdtempSync(join(tmpdir(), "salt-forecast-load-"));
    try {
      writeFileSync(join(root3, "book.json"), J(fb)); writeFileSync(join(root3, "ledger.json"), J({ v: "v1", ledger: { PRICING: { v: "v1" }, ...docs } }));
      const pl = JSON.parse(payload(join(root3, "book.json"), join(root3, "ledger.json"), "r"));
      ok(r.ok && rd.state.FORECAST.books.salt.use7 === 4 && rd.state.FORECAST_LOG.weeks.length === 1 && pl.derived.FORECAST_LOG.weeks.length === 1 && pl.derived.FORECAST.today === "2026-12-18" && !("FORECAST" in pl.book),
        "D8 the Book takes the forecast and its log as derived documents and reads them back; the load sends them apart from the book: " + J([r, Object.keys(pl.derived)]));
    } finally { rmSync(root3, { recursive: true, force: true }); }
  });

  await guarded("D9", async () => {
    const sales = [];
    for (let d = 1; d <= 30; d++) sales.push({ rid: "s" + (100 + d), ...sale("2026-11-" + String(d).padStart(2, "0"), 2) });
    const state = { PROD_ORDER: ["salt"], STOCK: { today: TODAY, books: {} }, FORECAST: { today: TODAY, books: { salt: { use7: 21 } } },
      FORECAST_LOG: { weeks: [{ week: "2026-12-07", on: "2026-12-07", books: { salt: { use7: 9 } } }] } };
    const r = makerWeek({ version: 1, state, sales, lostDemand: [] }, [], { v: 1, books: {}, all: null }, TODAY);
    const old = makerWeek({ version: 1, state: { ...state, FORECAST: { ...state.FORECAST, today: "2026-12-17" } }, sales, lostDemand: [] }, [], { v: 1, books: {}, all: null }, TODAY);
    const f = r.forecast.salt;
    ok(f.next7 === 21 && old.forecast.salt.next7 === null && f.rows[0].kind === "kept" && f.rows[0].forecast === 9 && f.rows.slice(1).every((x) => x.kind === "rebuilt") && f.n === f.rows.length,
      "D9 the week's reading carries today's forecast (only when measured today) and the score, the kept week first: " + J([f.next7, old.forecast.salt.next7, f.rows.map((x) => x.kind)]));

    const reading = { today: TODAY, weeks: ["2026-12-14", "2026-12-07"], days: 5,
      books: { salt: [{ week: "2026-12-14", partial: true, units: 2, revenue: 200, margin: 80, noCost: 0, cashIn: 0, undatedPays: 0, cover: null, turned: { orders: 0, units: 0 }, fresh: 0, lapsed: 0, freshCodes: [], lapsedCodes: [] }] },
      all: [{ week: "2026-12-14", partial: true, units: null, revenue: 200, margin: 80, noCost: 0, cashIn: 0, undatedPays: 0, cover: null, turned: { orders: 0, units: null }, fresh: 0, lapsed: 0, freshCodes: [], lapsedCodes: [] }],
      targets: null, against: { salt: null, all: null }, wow: { all: null, salt: null },
      forecast: { salt: { next7: 21, n: 3, scored: 3, mape: 15, bias: -12, last: { week: "2026-12-07", on: "2026-12-07", kind: "kept", forecast: 17, actual: 20, err: -3, pct: -15 },
        rows: [{ week: "2026-12-07", kind: "kept" }, { week: "2026-11-30", kind: "rebuilt" }, { week: "2026-11-23", kind: "rebuilt" }] } } };
    const stock = { ok: true, today: TODAY, books: { salt: { shelf: 3, free: 1, commit: 2, coverDays: 7, transit: 0, light: "amber" } }, by: {} };
    const p = await richOwnerPage({ pageWork, extra: (route) => (route === "/all/maker/stock" ? stock : route === "/all/maker/week" ? { ok: true, reading } : undefined) });
    try {
      const d = p.d; await p.work.quiet();
      byAct(d, "nav.needs").click(); await p.work.quiet(); await p.work.quiet();
      const line = d.querySelector('#nStock tr[data-forecast="salt"]'), said = t(line);
      const cells = line ? [...line.querySelectorAll("td")].map(t) : [], head = line ? t(line.querySelector("th")) : "";
      ok(!!line && J(cells) === J(["21", "17", "20", "15% under"]) && /7 d from 07 Dec · 3 wk: 15% off on average, runs under/.test(head)
        && t(line.querySelector("[data-rebuilt]")) === "2 of 3 rebuilt",
        "D9 Salt Admin draws a book's forecast, last week scored and the weeks scored, and says how many were rebuilt: " + said);
    } finally { p.w.close(); }
  });
  await guarded("D10", async () => {
    const { exportBook } = await import("../tools/book-export.mjs");
    const { seedHash } = await import("../tools/d1.mjs");
    const { compareReads } = await import("../src/book-read.js");
    const root4 = mkdtempSync(join(tmpdir(), "salt-forecast-m1-"));
    try {
      mkdirSync(join(root4, "ledger"), { recursive: true });
      const posts = [];
      const fetchImpl = async (url, init) => {
        const p = new URL(url).pathname;
        if (p === "/book/ledger") return Response.json({ ok: true, rev: 5, tapped: [], book: { sales: [], purchases: [] }, derived: {} });
        if (p === "/book/derived") { const d = JSON.parse(init.body).derived; posts.push(Object.keys(d)); return "FORECAST" in d ? Response.json({ ok: false, error: "FORECAST is not a derived document" }, { status: 400 }) : Response.json({ ok: true, changed: 1 }); }
        return Response.json({ ok: false }, { status: 404 });
      };
      const run = (cmd) => { if (cmd === "ledger.mjs") writeFileSync(join(root4, "ledger", "ledger.json"), J({ v: "v1", ledger: { PRICING: { v: "x" }, FORECAST: { today: "2026-12-30", books: {} }, FORECAST_LOG: { weeks: [] } } })); return ""; };   /* book-read-ok: a fake workspace in a temp folder */
      const r = await exportBook({ base: "https://salt.test", env: { SALT_BOOK_KEY: "bk" }, root: root4, fetchImpl, run, now: new Date("2026-12-20T17:00:00.000Z"), tries: 1, wait: 0 });
      ok(r.ok && posts.length === 2 && !posts[0].includes("FORECAST") && posts[1].join() === "FORECAST,FORECAST_LOG" && r.steps.some((x) => /forecast documents were not taken \(HTTP 400\)/.test(x)),
        "D10 a Worker that refuses the forecast documents costs one step line and the export answers ok, the five documents sent first: " + J([r.ok, posts, r.steps]));
      const file = join(root4, "ledger", "forecast-log.json");
      writeFileSync(file, '[\n{"week":"2026-12-07","on":"2026-12-07","books":{"salt":{"use7":3}}},\n{"week":"2026-12-14"\n');
      const was = readFileSync(file, "utf8");
      let threw = null; try { forecastLog(file, { today: "2026-12-21", books: { salt: { use7: 4 } } }, "2026-12-21", 1); } catch (e) { threw = e.code; }
      writeFileSync(file, '[{"week":"2026-12-07","on":"2026-12-07","books":{"salt":{"use7":3}}},{"week":"bad"}]\n');
      let threw2 = null; try { forecastLog(file, { today: "2026-12-21", books: { salt: { use7: 4 } } }, "2026-12-21", 1); } catch (e) { threw2 = e.code; }
      ok(threw === "LOG_UNREADABLE" && threw2 === "LOG_SHAPE" && readFileSync(file, "utf8").includes('"bad"') && was.length > 0,
        "D10 a log that will not read, or holds a line of another shape, is left as it is: " + J([threw, threw2]));
    } finally { rmSync(root4, { recursive: true, force: true }); }
    const body = { v: "v1", stamped: "x", ledger: { sales: [], PRICING: { a: 1 }, FORECAST: { today: "2026-12-18", books: {} }, FORECAST_LOG: { weeks: [] } } };
    const drift = { ...body, ledger: { ...body.ledger, FORECAST: { today: "2026-12-19", books: { salt: { use7: 9 } } }, FORECAST_LOG: { weeks: [{ week: "2026-12-14" }] } } };
    const st = { sales: [], purchases: [], customerRefunds: [], version: "v1" };
    const cmp = compareReads({ ...st, state: { A: 1 } }, { ok: true, book: { sales: [], purchases: [], customerRefunds: [] }, state: { A: 1, FORECAST: { today: "x" }, FORECAST_LOG: { weeks: [] } }, v: "v1", rows: { sales: [], purchases: [] } });
    ok(seedHash(body) === seedHash(drift) && !cmp.differ.some((x) => /FORECAST/.test(x)),
      "D10 the seed hash and the readcheck leave the forecast and its log out: " + J(cmp));
  });
}
