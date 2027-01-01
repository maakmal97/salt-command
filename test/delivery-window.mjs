/* test/delivery-window.mjs: A DELIVERY'S TIME WINDOW. As soon as it can, or one hour of a
 * day (31 Dec 2026; six four-hour windows before it) inside the Counter's hours (Salt Admin's weekly schedule and manual
 * override), a closed day offering none; a window partly inside says the part inside. The Worker takes
 * what the page offers (one rule, stmt/window.js, carried to the page as text), the order keeps the window and its span,
 * Salt Admin's card says it, and no ledger entry carries it. Every assertion was proved red by its own mutation. */
import { startAt, leaveAt } from "./counter-b-kit.mjs";
import { webcrypto } from "node:crypto";
/* a delivery seals its address to the slip key, so this Counter files one */
const SLIP_PUB = await (async () => { const k = await webcrypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]); const j = await webcrypto.subtle.exportKey("jwk", k.publicKey); return { kty: j.kty, crv: j.crv, x: j.x, y: j.y }; })();
const U = "wrnd-zwse", PASS = "fixture-pass-window-01";

export async function run({ ok }) {
  const Wn = await import("../stmt/window.js"), O = await import("../stmt/orders.js"), H = await import("../stmt/hours.js");
  const W = await import("../stmt/words.js");
  const HR = 3600000;
  const week = (open, close, shut = []) => ({ schedule: { days: [0, 1, 2, 3, 4, 5, 6].map((d) => (shut.includes(d) ? null : { open, close })) }, manual: null });
  /* Saturday 10 Oct 2026, 13:30 in Kuala Lumpur */
  const at = Date.parse("2026-10-10T05:30:00Z");

  /* 1. THE RULE */
  const nine = week("09:00", "21:00", [0]), on = (day, cfg, t = at) => Wn.slotsOn(day, cfg, t).map((x) => x.slot.slice(11) + " " + x.span);
  ok(on("2026-10-10", nine).join() === "14 14:00-15:00,15 15:00-16:00,16 16:00-17:00,17 17:00-18:00,18 18:00-19:00,19 19:00-20:00,20 20:00-21:00",
    "today offers every hour still to start inside the hours, each its own: " + on("2026-10-10", nine));
  ok(on("2026-10-11", nine).length === 0 && on("2026-10-12", nine).length === 12 && on("2026-10-12", nine)[0] === "09 09:00-10:00", "a closed day offers none, and an open one each of its hours: " + on("2026-10-12", nine));
  ok(on("2026-10-12", week("09:30", "11:00"))[0] === "09 09:30-10:00" && on("2026-10-11", null).length === 24 && on("2026-10-17", null).length === 14 && on("2026-10-18", null).length === 0,
    "an hour partly inside says the part inside; with no hours set every hour is open, to seven days on and no further");
  const shut = { schedule: nine.schedule, manual: { open: false, until: "2026-10-12T02:00:00.000Z" } };
  ok(on("2026-10-12", shut)[0] === "10 10:00-11:00" && on("2026-10-10", shut).length === 0,
    "a manual close leaves only the hours after it: " + JSON.stringify([on("2026-10-12", shut)[0], on("2026-10-10", shut)]));
  ok(on("2026-10-12", week("09:00", "21:00", [0, 1, 2, 3, 4, 5, 6])).length === 0, "a week closed every day offers no window");
  ok(Wn.slotTake("2026-10-10T13", nine, at).span === "13:00-14:00" && Wn.slotTake("2026-10-10T12", nine, at).error === "slot"
    && Wn.slotTake("2026-10-11T08", nine, at).error === "slot" && Wn.slotTake("2026-10-19T08", nine, at).error === "slot"
    && Wn.slotTake("2026-10-10T24", nine, at).error === "slot" && Wn.slotTake("2026-02-30T08", null, at).error === "slot",
    "the Worker takes a window begun but not ended, and refuses one ended, one wholly outside the hours, one past eight days, an hour not a window's, a day that is not one");

  /* 2. ONE RULE ON BOTH SIDES: the page carries the Worker's own source, ES5, and computes the same over a grid of times */
  const src = [Wn.slotSpan, Wn.slotsOn, H.openParts, Wn.slotStart, Wn.leadMs, Wn.startNeed, Wn.startedAt, Wn.payBy, Wn.slotKept, Wn.slotLoad, Wn.slotsFull].map(String).join("\n");
  ok(!/[\\`]|=>|\blet\b|\bconst\b/.test(src), "the window rule the page carries is ES5 with no backslash or backtick, so it rides in the template literal as it is");
  const { landingPage } = await import("../stmt/page.js");
  const html = landingPage("", "nw", null, null), script = html.slice(html.lastIndexOf('<script nonce="nw">') + 19, html.lastIndexOf("</script>"));
  ok([Wn.slotsOn, Wn.slotSpan, H.openParts, Wn.startedAt, Wn.payBy, Wn.slotKept, Wn.slotLoad].every((f) => script.includes(f.toString())) && !script.includes("__WINDOW") && script.includes("var START=" + JSON.stringify(Wn.START)),
    "the page's script carries the functions and the clock's figures as the Worker has them, the hours' one rule (openParts) included");
  /* the functions as the page's own script holds them, never the Worker's source again: a page carrying anything else differs */
  const s0 = script.indexOf("function slotSpan("), s1 = script.indexOf("var START=");
  let paged = { slotsOn: () => "missing" };
  try { if (s0 >= 0 && s1 > s0) paged = new Function(script.slice(s0, s1) + "\nreturn {slotsOn: slotsOn};")(); } catch (e) { paged = { slotsOn: () => "throws" }; }
  let differ = 0, n = 0;
  /* and two weeks with spans past midnight, one every night, one a Friday and Saturday late */
  const late = week("09:00", "21:00", [0]); late.schedule.days[5] = { open: "09:00", close: "02:00" }; late.schedule.days[6] = { open: "10:00", close: "02:00" };
  for (const cfg of [null, nine, shut, week("06:30", "10:15", [3, 6]), week("20:00", "03:00", [2]), late]) for (let t = at; t < at + 9 * 24 * HR; t += 97 * 60000)
    for (const day of [0, 1, 6].map((k) => new Date(t + (8 + 24 * k) * HR).toISOString().slice(0, 10))) { n++; if (JSON.stringify(paged.slotsOn(day, cfg, t)) !== JSON.stringify(Wn.slotsOn(day, cfg, t))) differ++; }
  ok(n > 2000 && differ === 0, "the page's copy offers what the Worker's offers at every point of nine days: " + differ + " of " + n);

  /* 3. THE HOURS AS STORED: a fault reads as none set, never as closed */
  ok(JSON.stringify(H.windowHours(null)) === JSON.stringify({ schedule: null, manual: null })
    && H.windowHours({ schedule: { days: [1] } }).schedule === null
    && H.windowHours({ schedule: nine.schedule, manual: { open: true, until: "nope" } }).manual === null
    && H.windowHours({ schedule: nine.schedule }).schedule.days[1].open === "09:00",
    "the hours a window reads are Salt Admin's, a schedule or override that does not validate reading as none set");
  const stored = await H.hoursConfig({ STMT: { get: async () => { throw new Error("down"); } } });
  ok(stored.schedule === null && stored.manual === null, "a store that cannot be read offers every window rather than refusing an order");

  /* 4. THE WORKER AT PLACE */
  const iso = new Date(at).toISOString();
  const base = { product: "salt", qty: 1, mode: "deliver", unit: 100, total: 100, place: "Taman Contoh", forFriend: false, rid: "a".repeat(32), digest: "d" };
  const placed = O.decidePlace(U, Object.assign({ slot: "2026-10-12T09" }, base), [], iso, "d", "customer", null, { hours: nine });
  ok(placed.ev && placed.ev.order.slot === "2026-10-12T09" && placed.ev.order.slotSpan === "09:00-10:00",
    "a delivery placed with a window keeps it and the span the hours give it: " + JSON.stringify(placed.ev && [placed.ev.order.slot, placed.ev.order.slotSpan]));
  const outside = O.decidePlace(U, Object.assign({ slot: "2026-10-11T04" }, base), [], iso, "d", "customer", null, { hours: nine });
  ok(outside.code === "slot" && outside.error === W.EN["e.slot"], "a window the hours close is refused in the customer's words: " + JSON.stringify(outside));
  const open = O.decidePlace(U, Object.assign({ slot: "2026-10-11T04" }, base), [], iso, "d", "customer", null, {});
  ok(open.ev && open.ev.order.slotSpan === "04:00-05:00", "with no hours set the same window is taken whole");
  const collect = O.decidePlace(U, Object.assign({}, base, { mode: "collect", slot: "2026-10-12T09" }), [], iso, "d", "customer", null, { hours: nine });
  const both = O.decidePlace(U, Object.assign({}, base, { slot: "2026-10-12T09", wantBy: "2026-10-14" }), [], iso, "d", "customer", null, { hours: nine });
  ok(!!collect.error && !collect.ev && !!both.error && !both.ev, "a window is a delivery's, and never beside a day: " + JSON.stringify([collect.error, both.error]));
  const asap = O.decidePlace(U, base, [], iso, "d", "customer", null, { hours: nine });
  ok(asap.ev && !("slot" in asap.ev.order) && !("slotSpan" in asap.ev.order), "a delivery with none is as soon as it can, and carries no window");
  const view = O.customerView(placed.ev.order);
  ok(view.slot === "2026-10-12T09" && view.slotSpan === "09:00-10:00", "the customer's view carries the window and its span");

  /* the review is reserved on the window too, so a window changed under the card is never accepted unseen */
  const o = Object.assign({}, placed.ev.order);
  const terms = Object.fromEntries(["status", "product", "qty", "total", "mode", "place", "forFriend", "wantBy", "slot"].map((k) => [k, o[k] ?? null]));
  ok(!!O.decideDesk(o, { reserveReview: terms }, iso).ev, "the review is reserved on the order as the card read it, its window included");
  ok(O.decideDesk(Object.assign({}, o, { slot: "2026-10-12T12" }), { reserveReview: terms }, iso).status === 409,
    "and refused when the window moved since the card read it");
  /* an amendment carries a window: decideReplace takes it and checks it as Place does */
  const rep = O.decideReplace(o, { product: "salt", qty: 2, mode: "deliver", unit: 100, total: 200, place: "Taman Contoh", forFriend: false, rid: "b".repeat(32),
    week: "", digest: "d", slot: "2026-10-12T12" }, [o], iso, "d", { hours: nine });
  ok(rep.place && rep.place.order.slot === "2026-10-12T12" && rep.place.order.slotSpan === "12:00-13:00", "an amendment before Accept may change the window, checked as Place checks it");
  const { makerOrderFault } = await import("../src/maker.js");
  ok(makerOrderFault("amend", { u: "ab", product: "salt", qty: 1, mode: "deliver", forFriend: false, rid: "c".repeat(32), digest: "d", slot: "2026-10-12T09" }) === ""
    && /window/.test(makerOrderFault("amend", { u: "ab", product: "salt", qty: 1, mode: "deliver", forFriend: false, rid: "c".repeat(32), digest: "d", slot: "2026-10-12T9" }) || ""),
    "the Desk's bridge takes a window in the shape the Counter writes it and nothing else");

  /* 5. NO LEDGER ENTRY CARRIES IT: the row is dated and priced as before, the window being the site's and the cards' */
  const { pendingEntry } = await import("../src/orders.js");
  const pe = pendingEntry(Object.assign({}, o, { history: [{ at: iso, status: "acknowledged", by: "desk" }] }), "CX0-AA", iso);
  ok(pe && !/2026-10-12T09|09:00-10:00|slot/.test(JSON.stringify(pe)), "the pending row carries neither the window nor its span");

  /* 6. THE CARD: Salt Admin's order card says the part of the window inside the hours (the Desk draws no order card) */
  const { OWNER_JS } = await import("../stmt/owner.js");
  ok(/Wanted '\+String\(order\.slotSpan\)\.replace\('-',' to '\)/.test(OWNER_JS), "Salt Admin's order card says the span too");

  /* 7. THE SHEET: a delivery asks As soon as it can or a window open now, the span said, and Place sends the window */
  const C = await import("../tools/stmt-crypto.mjs"), { webcrypto } = await import("node:crypto"), { JSDOM } = await import("jsdom");
  const ck = await C.contentKey("test-secret", U);
  const list = { at: "2026-10-10T03:59:00Z", digest: "dw1", week: { label: "5 to 11 Oct 2026", monday: "2026-10-05" }, soon: [],
    products: [{ product: "salt", unit: "unit", basis: "tier", tier: "Gold", sizes: [{ q: 1, price: 100 }, { q: 2, price: 190 }] }] };
  const prices = Object.assign({ at: list.at, week: list.week.monday, digest: list.digest }, await C.encryptWith(ck, JSON.stringify(list)));
  /* every day 09:15 to 09:45: one hour a day is ever open, 09, whatever the clock */
  const narrow = week("09:15", "09:45");
  const drive = async (hours, opt = {}) => {
    const posted = [];
    const body = { ok: true, wrap: await C.wrapKey(PASS, ck), session: "sess-win", prices,
      env: await C.encryptWith(ck, JSON.stringify({ statements: [{ issued: "2026-09-01", label: "September", body: "<p>Statement</p>" }] })) };
    const dom = new JSDOM(landingPage(U, "nwin", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      win.scrollTo = () => {}; win.HTMLElement.prototype.scrollIntoView = () => {};
      /* the page's ten-second poll, kept so a test can run it at once */
      if (opt.poll) { const si = win.setInterval.bind(win); win.setInterval = (f, ms, ...a) => { if (ms === 10000) opt.poll.fn = f; return si(f, ms, ...a); }; }
      win.fetch = async (path, init) => {
        const p = String(path), m = (init && init.method) || "GET";
        const reply = (status, b) => ({ ok: status === 200, status, type: "basic", json: async () => b });
        if (p === "/open") return reply(200, body);
        if (p === "/slip/key") return reply(200, { ok: true, key: SLIP_PUB });
        if (p === "/hours") { if (opt.failFirst && !opt.failed) { opt.failed = true; return reply(503, { ok: false }); } return reply(200, Object.assign({ open: true, source: "schedule", nextChange: null, nextOpen: null }, { config: hours })); }
        if (p === "/orders" && m === "GET") return reply(200, { ok: true, orders: opt.orders || [] });
        if (p === "/orders" && m === "POST") { const j = JSON.parse(init.body); posted.push(j);
          return reply(200, { ok: true, order: { id: "20261010050000-wwww", product: "salt", qty: j.qty, status: "placed", mode: j.mode, at: "2026-10-10T05:00:00Z", total: j.total, history: [], msgs: [] } }); }
        return reply(404, { ok: false });
      };
    } });
    const w = dom.window, d = w.document;
    d.getElementById("un").value = U; d.getElementById("pw").value = PASS;
    d.getElementById("f").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    for (let i = 0; i < 200 && !d.getElementById("oNew"); i++) await new Promise((r) => setTimeout(r, 25));
    return { w, d, posted };
  };
  const wait = async (f) => { for (let i = 0; i < 160 && !f(); i++) await new Promise((r) => setTimeout(r, 25)); return f(); };
  const S = await drive(narrow);
  try {
    const { w, d, posted } = S;
    await wait(() => true);
    await new Promise((r) => setTimeout(r, 120));   /* the hours read, which the page makes on its own */
    await startAt(d);
    d.querySelector('#osheet [data-k="mode:1"]').click();
    const wins = () => [...d.querySelectorAll('#osheet [data-k^="win:"]')], days = () => [...(d.getElementById("oDay") || { options: [] }).options].map((x) => x.value), hrs = () => [...(d.getElementById("oHour") || { options: [] }).options].map((x) => x.value);
    const set = (id, v) => { const c = d.getElementById(id); c.value = v; c.dispatchEvent(new w.Event("change", { bubbles: true })); };
    ok(await wait(() => wins().length === 2) && wins()[0].textContent === W.EN["sh.soon"] && wins().every((b) => b.getAttribute("aria-pressed") === "false") && wins()[1].textContent === "Pick an hour" && !d.getElementById("oDay"),
      "a delivery's When is As soon as it can or an hour he picks, neither chosen to start with: " + wins().map((b) => b.textContent).join(" | "));
    ok(!d.getElementById("oWant") && !d.querySelector('#osheet [data-k^="when:"]'), "a delivery is never asked for a day beside its hour");
    wins()[1].click();
    ok(days().length >= 6 && hrs().length === 2 && hrs()[0] === "" && d.getElementById("oGo").getAttribute("aria-disabled") === "true",
      "picking an hour asks the day and the hour, those the hours leave open alone, and waits for the hour: " + JSON.stringify([days(), hrs()]));
    const day2 = days()[1]; set("oDay", day2);
    ok(hrs()[1] === day2 + "T09", "another day brings its own hours: " + JSON.stringify(hrs()));
    set("oHour", day2 + "T09"); const nx = { slot: day2 + "T09" };
    const hint = [...d.querySelectorAll("#osheet .amb-field__hint")].map((x) => x.textContent).join(" | ");
    ok(/Delivery will be between 09:15 and 09:45 on .* To keep it, 60% is paid by .* 09:00\./.test(hint), "an hour partly inside the hours says the part inside, and until when 60% is paid: " + hint);
    /* the area lives in a spot, picked through Add a spot, so the window is chosen first and the spot after */
    d.getElementById("spAdd").click(); await new Promise((r) => setTimeout(r, 60));
    for (const [id, v] of [["spName", "Home"], ["spAddr", "12 Jalan Taman Contoh"]]) { d.getElementById(id).value = v; d.getElementById(id).dispatchEvent(new w.Event("input", { bubbles: true })); }
    d.getElementById("spUse").click(); await new Promise((r) => setTimeout(r, 60)); leaveAt(d);
    d.getElementById("oGo").click();
    const check = d.getElementById("osheet").textContent;
    ok(check.includes(W.EN["sh.winRow"]) && /between 09:15 and 09:45/.test(check), "the check says the delivery time and its span: " + check.slice(0, 240));
    d.getElementById("oPlace").click();
    ok(await wait(() => posted.length === 1) && posted[0].slot === nx.slot && !("wantBy" in posted[0]),
      "Place sends the window the sheet offered, and no day: " + JSON.stringify(posted[0] && [posted[0].slot, posted[0].wantBy]));
  } finally { await new Promise((r) => setTimeout(r, 80)); S.w.close(); }

  /* 8. A SHEET OPENED WHILE THE HOURS COULD NOT BE READ is drawn again when a later read lands, so it offers only the windows
     they leave */
  const poll = {};
  const S2 = await drive(narrow, { failFirst: true, poll });
  try {
    const { d } = S2;
    await startAt(d);
    d.querySelector('#osheet [data-k="mode:1"]').click();
    d.querySelector('#osheet [data-k="win:1"]').click();
    const hrs = () => (d.getElementById("oHour") || { options: [] }).options.length - 1, day = d.getElementById("oDay"); day.value = day.options[1].value; day.dispatchEvent(new S2.w.Event("change", { bubbles: true }));
    const early = hrs();
    if (poll.fn) poll.fn();
    ok(early === 24 && await wait(() => hrs() === 1), "a sheet opened before the hours were read offers every hour, then only those the hours leave once they land: " + JSON.stringify([early, hrs()]));
  } finally { await new Promise((r) => setTimeout(r, 80)); S2.w.close(); }

  /* 9. AN AMENDMENT KEEPS THE ORDER'S OWN WINDOW while it is still to end, begun or not */
  const klNow = new Date(Date.now() + 8 * 3600e3), wNow = klNow.getUTCHours();
  const running = klNow.toISOString().slice(0, 10) + "T" + String(wNow).padStart(2, "0"), runSpan = String(wNow).padStart(2, "0") + ":00-" + String(wNow + 1).padStart(2, "0") + ":00";
  const mine = { id: "20261010050000-amnd", at: new Date(Date.now() - 600000).toISOString(), product: "salt", qty: 1, unit: 100, total: 100, delivery: 0, mode: "deliver",
    place: "Taman Contoh", slot: running, slotSpan: runSpan, paid: 0, moved: 0, status: "placed", history: [{ at: new Date(Date.now() - 600000).toISOString(), status: "placed", by: "customer" }], msgs: [] };
  const S3 = await drive(null, { orders: [mine] });
  try {
    const { d } = S3;
    await wait(() => d.querySelector('#pOrder [data-row="' + mine.id + '"]'));
    d.querySelector('#pOrder [data-row="' + mine.id + '"]').click();
    const amendBtn = () => [...d.querySelectorAll("#pOrder button")].find((b) => b.textContent === W.EN["ord.amend"]);
    await wait(() => amendBtn());
    amendBtn().click();
    ok(await wait(() => d.getElementById("oHour")) && d.getElementById("oHour").value === running && d.querySelector('#osheet [data-k="win:1"]').getAttribute("aria-pressed") === "true",
      "amending an order whose hour has begun keeps that hour chosen, never silently As soon as it can: " + JSON.stringify([running, (d.getElementById("oHour") || {}).value]));
    /* an amendment's sizes stand under their book's mark thumb, its shape's name drawn beside it, once (his yes of 27 Dec 2026) */
    const lg = d.querySelector("#osheet fieldset.amb-options > legend");
    ok(!!lg && !!lg.querySelector(".amb-thumb--mark") && /^(Cube|Droplet|Lozenge|Capsule|Starburst|Ring)$/.test(lg.textContent.trim()) && !!lg.querySelector("[data-named]") && !lg.querySelector(".amb-vh") && !!d.querySelector('#osheet input[data-k^="size"]'),
      "amending an order, the sheet's sizes stand under their book's mark thumb, its shape's name drawn beside it, once: " + (lg ? lg.innerHTML.slice(0, 160) : "no legend"));
    d.getElementById("oGo").click();
    const check = (d.getElementById("osheet") || {}).textContent || "";
    ok(check.includes(W.EN["sh.winRow"]) && new RegExp("between " + String(wNow).padStart(2, "0") + ":00 and ").test(check),
      "and the check screen says that window, as Place sends it: " + check.slice(0, 300));
  } finally { await new Promise((r) => setTimeout(r, 80)); S3.w.close(); }

  /* 10. A CHANGE OF ONE WANTED AS SOON AS IT CAN STANDS AT ASAP: it has its time already, so it is not asked for again */
  const soon = Object.assign({}, mine, { id: "20261010050000-asap", slot: undefined, slotSpan: undefined });
  const S4 = await drive(null, { orders: [soon] });
  try {
    const { d } = S4, amendBtn = () => [...d.querySelectorAll("#pOrder button")].find((b) => b.textContent === W.EN["ord.amend"]);
    await wait(() => d.querySelector('#pOrder [data-row="' + soon.id + '"]'));
    d.querySelector('#pOrder [data-row="' + soon.id + '"]').click();
    await wait(() => amendBtn());
    amendBtn().click();
    ok(await wait(() => d.querySelector('#osheet [data-k="win:0"]')) && d.querySelector('#osheet [data-k="win:0"]').getAttribute("aria-pressed") === "true" && d.getElementById("oGo").getAttribute("aria-disabled") !== "true",
      "amending an order wanted as soon as it can, ASAP stands chosen and Review goes");
  } finally { await new Promise((r) => setTimeout(r, 80)); S4.w.close(); }

  /* 11. A NEW DELIVERY WAITS FOR ITS TIME: with the spot and where to leave it given, Review still asks for ASAP or an hour */
  const S5 = await drive(null);
  try {
    const { w, d } = S5;
    await startAt(d);
    d.querySelector('#osheet [data-k="mode:1"]').click();
    d.getElementById("spAdd").click(); await new Promise((r) => setTimeout(r, 60));
    for (const [id, v] of [["spName", "Home"], ["spAddr", "12 Jalan Taman Contoh"]]) { d.getElementById(id).value = v; d.getElementById(id).dispatchEvent(new w.Event("input", { bubbles: true })); }
    d.getElementById("spUse").click(); await new Promise((r) => setTimeout(r, 60)); leaveAt(d);
    const go = () => d.getElementById("oGo").getAttribute("aria-disabled") === "true", foot = () => d.querySelector("#osheet .ototal").textContent;
    const before = [go(), foot().includes(W.EN["sh.whyTime"])];
    d.querySelector('#osheet [data-k="win:0"]').click();
    ok(before[0] && before[1] && !go() && !foot().includes(W.EN["sh.whyTime"]), "a new delivery is not reviewed until ASAP or an hour is chosen, and the foot says so: " + JSON.stringify(before));
  } finally { await new Promise((r) => setTimeout(r, 80)); S5.w.close(); }
}
