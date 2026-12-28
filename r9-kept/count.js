async () => {
  const FROM = "2026-12-27T19:00:18Z", from = Date.parse(FROM), to = Date.now();
  const q = async (needle, extra = []) => {
    const r = await cloudflare.request({ method: "POST", path: `/accounts/${accountId}/workers/observability/telemetry/query`, body: { queryId: "engine-both", timeframe: { from, to }, view: "events", limit: 1000,
      parameters: { datasets: ["cloudflare-workers"], filters: [{ key: "$workers.scriptName", operation: "eq", type: "string", value: "rhecyfkwwn3j" }, ...extra], ...(needle ? { needle: { value: needle, isRegex: false, matchCase: false } } : {}) } } });
    return ((r.result.events && r.result.events.events) || []).map((e) => ({ at: new Date(e.timestamp).toISOString(), text: String(e.source?.message || "") }));
  };
  const [entries, alone, differs, notCompared, errors] = await Promise.all([q("engine both: entry"), q("by the Rust alone"), q("differs"), q("not compared:"),
    q(null, [{ key: "$metadata.level", operation: "eq", type: "string", value: "error" }])]);
  const dbs = await cloudflare.request({ method: "GET", path: `/accounts/${accountId}/d1/database`, query: { name: "salt_ledger" } });
  const d = await cloudflare.request({ method: "POST", path: `/accounts/${accountId}/d1/database/${dbs.result[0].uuid}/query`,
    body: { sql: `SELECT collection, COALESCE(amend_kind,'') AS kind, status, decided_at FROM draft WHERE decided_at >= '${FROM}' ORDER BY decided_at` } });
  const p = await cloudflare.request({ method: "POST", path: `/accounts/${accountId}/d1/database/${dbs.result[0].uuid}/query`,
    body: { sql: `SELECT collection, COALESCE(amend_kind,'') AS kind, status, COUNT(*) AS n FROM draft WHERE status NOT IN ('approved','committed','rejected') GROUP BY 1,2,3` } });
  const mine = (l) => l.filter((e) => e.text.startsWith("engine")), dec = d.result[0].results;
  const sales = dec.filter((r) => r.collection === "sales" && !r.kind && r.status === "approved");
  const lines = mine(entries); const clean = lines.filter((e) => /: \d+ compared, 0 differ, 0 not compared/.test(e.text)).length, same = mine(alone).filter((e) => /a booking by the Rust alone: the same, 0 of its calls/.test(e.text)).length;
  return { now: new Date(to).toISOString(), sales: sales.map((r) => r.decided_at), decided: dec.length, entries: lines.length, clean, same, views: mine(alone).filter((e) => /a view of \d+ open by the Rust alone: the same, 0 of its calls/.test(e.text)).length,
    waiting: p.result[0].results, last: dec.slice(-3),
    odd: mine(alone).filter((e) => !/by the Rust alone: the same, 0 of its calls/.test(e.text)).map((e) => [e.at, e.text.slice(0, 160)]),
    differs: mine(differs).map((e) => [e.at, e.text.slice(0, 120)]), notCompared: mine(notCompared).map((e) => [e.at, e.text.slice(0, 120)]), errors: errors.map((e) => [e.at, e.text.slice(0, 100)]) };
}
