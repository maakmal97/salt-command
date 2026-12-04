/* test/no-lookup-check.mjs: the guard of test/no-lookup.mjs is in force in the process the sections run in, put there by verify.mjs's
 * prelude (read before this module loads it itself). A fixture host fails at once with ENOTFOUND naming the guard, through the three
 * roads the code under test took to the network: a lookup, a socket (how Node's net and http connect) and fetch; localhost and an
 * address still resolve. Each check red under its own mutation (test/no-lookup.mutations.json); the prelude's import line, removed from
 * test/verify.mjs, was proved red by hand (04 Dec 2026), since tools/section.mjs builds its shard from the checkout's own verify.mjs. */
import dns from "node:dns";
import net from "node:net";

const timed = async (f) => { const t = performance.now(); const r = await f(); return { ...r, ms: Math.round(performance.now() - t) }; };

export async function run({ ok }) {
  const byPrelude = dns.lookup.noLookup === true;
  const { NO_LOOKUP, lookupAllowed } = await import("./no-lookup.mjs");
  const look = await timed(() => new Promise((res) => dns.lookup("push.example", (e, a) => res({ code: e && e.code, msg: String(e && e.message), a }))));
  ok(byPrelude && look.code === "ENOTFOUND" && look.msg.includes(NO_LOOKUP) && look.ms < 1000,
    "the prelude installs the guard, and a lookup of a fixture host fails at once with ENOTFOUND, naming it: " + JSON.stringify({ byPrelude, ...look }));
  const sock = await timed(() => new Promise((res) => { const s = net.connect(443, "counter.fixture.test"); s.on("error", (e) => res({ code: e.code, msg: String(e.message) })); s.on("connect", () => { s.destroy(); res({ code: "CONNECTED" }); }); }));
  ok(sock.code === "ENOTFOUND" && sock.msg.includes(NO_LOOKUP) && sock.ms < 1000,
    "and a socket to one: " + JSON.stringify(sock));
  const f = await timed(async () => { try { await fetch("https://push.example/p1", { method: "POST", body: "x" }); return { code: "ANSWERED" }; } catch (e) { return { code: e && e.cause && e.cause.code, msg: String(e && e.cause && e.cause.message) }; } });
  ok(f.code === "ENOTFOUND" && f.msg.includes(NO_LOOKUP) && f.ms < 2000,
    "and fetch to one is refused as fetch refuses an unknown host: " + JSON.stringify(f));
  const home = await new Promise((res) => dns.lookup("localhost", (e, a) => res({ e: e && e.code, a })));
  ok(!home.e && !!home.a && lookupAllowed("127.0.0.1") && lookupAllowed("[::1]") && !lookupAllowed("site.test"),
    "localhost still resolves, and an address is never looked up: " + JSON.stringify(home));
}
