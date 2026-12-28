async () => {
  /* Bookings since the switch, by the Desk Worker's log beside D1's decisions. Live at 16:52:14 UTC on 28 Dec 2026; the last isolate of the version before spoke at 16:52:24.
     The log keeps seven days, so the window moves on by itself, and each reading is written on R9's pull request. Each question has a name of its own and is asked again
     until the log answers in full (abr_level 1): several under one name came back with a part. `ticks` is the proof: the minute's runs the log holds beside the minutes gone. */
  const FROM = "2026-12-28T16:52:25Z", from = Math.max(Date.parse(FROM), Date.now() - 6.9 * 864e5), to = Date.now(); let part = 0;
  const q = async (needle, extra = [], view = "events") => {
    for (let i = 0; ; i++) {
      const r = await cloudflare.request({ method: "POST", path: `/accounts/${accountId}/workers/observability/telemetry/query`, body: { queryId: "rust-" + crypto.randomUUID(), timeframe: { from, to }, view, limit: 1000,
        parameters: { datasets: ["cloudflare-workers"], filters: [{ key: "$workers.scriptName", operation: "eq", type: "string", value: "rhecyfkwwn3j" }, ...extra], ...(needle ? { needle: { value: needle, isRegex: false, matchCase: false } } : {}) } } });
      const level = r.result.statistics && r.result.statistics.abr_level, ev = (r.result.events && r.result.events.events) || [];
      if (level !== 1 && i < 6) continue;
      if (level !== 1 || ev.length >= 1000) part++;
      return ev.map((e) => ({ at: new Date(e.timestamp).toISOString(), outcome: e.$workers?.outcome || "", ev: e.$workers?.eventType || "", cpu: e.$workers?.cpuTimeMs || 0, text: String(e.source?.message || e.$metadata?.message || "") }));
    }
  };
  const eq = (key, operation, value, type = "string") => [{ key, operation, type, value }], o = {};
  for (const [k, needle, extra] of [["entries", "engine wasm: entry"], ["whole", "by the JavaScript as well"], ["differs", "differs"], ["handed", "answered by the JavaScript"], ["both", "engine both:"], ["errors", null, eq("$metadata.level", "eq", "error")],
    ["notOk", null, eq("$workers.outcome", "neq", "ok")], ["slow", null, eq("$workers.cpuTimeMs", "gt", 500, "number")]]) o[k] = await q(needle, extra);
  const g = await cloudflare.request({ method: "POST", path: `/accounts/${accountId}/workers/observability/telemetry/query`, body: { queryId: "rust-" + crypto.randomUUID(), timeframe: { from, to }, view: "calculations", limit: 10,
    parameters: { datasets: ["cloudflare-workers"], filters: [...eq("$workers.scriptName", "eq", "rhecyfkwwn3j"), ...eq("$workers.eventType", "eq", "scheduled"), ...eq("$workers.outcome", "eq", "ok")], calculations: [{ operator: "count" }] } } });
  const ticks = g.result.calculations && g.result.calculations[0] && g.result.calculations[0].aggregates && g.result.calculations[0].aggregates[0] && g.result.calculations[0].aggregates[0].value;
  const dbs = await cloudflare.request({ method: "GET", path: `/accounts/${accountId}/d1/database`, query: { name: "salt_ledger" } });
  const sql = async (s) => (await cloudflare.request({ method: "POST", path: `/accounts/${accountId}/d1/database/${dbs.result[0].uuid}/query`, body: { sql: s } })).result[0].results;
  const decided = await sql(`SELECT collection, COALESCE(amend_kind,'') AS kind, status, decided_at FROM draft WHERE decided_at >= '${new Date(from).toISOString()}' ORDER BY decided_at`);
  const waiting = await sql("SELECT collection, COALESCE(amend_kind,'') AS kind, status, COUNT(*) AS n FROM draft WHERE status NOT IN ('approved','committed','rejected') GROUP BY 1,2,3");
  const mine = (l) => l.filter((e) => e.text.startsWith("engine")), say = (l) => l.slice(0, 12).map((e) => [e.at, e.text.slice(0, 200)]), books = mine(o.entries);
  return { now: new Date(to).toISOString(), from: new Date(from).toISOString(), inPart: part, ticks: `${ticks} of ${Math.floor((to - from) / 6e4)} minutes`, decided: decided.length, approved: decided.filter((r) => r.status === "approved" || r.status === "committed").length,
    sales: decided.filter((r) => r.collection === "sales" && !r.kind && r.status === "approved").map((r) => r.decided_at),
    byRust: books.length, noneByJs: books.filter((e) => /booked by the Rust, 0 of its calls by the JavaScript/.test(e.text)).length, wholeSame: mine(o.whole).filter((e) => /the same/.test(e.text)).map((e) => e.text.slice(13, 90)).slice(0, 10),
    DIFFERS: say(mine(o.differs)), HANDED: say(mine(o.handed)), both: say(mine(o.both)), errors: say(o.errors), notOk: o.notOk.filter((e) => e.outcome).slice(0, 12).map((e) => [e.at, e.outcome, e.ev, e.text.slice(0, 80)]),
    slow: o.slow.map((e) => [e.at, e.ev, e.cpu]).sort((a, b) => b[2] - a[2]).slice(0, 5), waiting, last: decided.slice(-3) };
}
