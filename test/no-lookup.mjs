/* test/no-lookup.mjs: THE SUITE LOOKS UP NO NAME (04 Dec 2026). Imported by test/verify.mjs's prelude, so every shard and every
 * tools/section.mjs run has it before a section starts.
 *
 * The suite reaches no network (verify.mjs's header), but the code under test still tries: a Counter page in a bare jsdom window opens its
 * live socket to its fixture host, a push wake goes to push.example, a Worker's outbound call to a fixture address. Each began with a DNS
 * lookup of a name that cannot resolve, and on this laptop one took 3 to 11 s to fail (counter.fixture.test 3.2 s, any *.example 11 s,
 * measured). A lookup holds one of libuv's four pool threads while it waits, so a few at once also held up the PBKDF2 and the file reads
 * queued behind them in the same shard. Traced over a whole run, 186 sections looked a name up.
 *
 * Every lookup but localhost and an address now fails at once with ENOTFOUND. A lookup or a socket met that refusal after the wait; fetch
 * and jsdom's WebSocket (undici) met their own 10 s connect timeout first (UND_ERR_CONNECT_TIMEOUT) and now meet ENOTFOUND: no code under
 * test branches on which (grepped 04 Dec 2026). The message names this guard, which the suite's own check reads. Child processes are not
 * covered: a tool a section spawns starts without it. */
import dns from "node:dns";
import net from "node:net";

export const NO_LOOKUP = "the suite looks up no name";
const real = dns.lookup;

export function lookupAllowed(host) {
  const h = String(host || "");
  return /^localhost$/i.test(h) || net.isIP(h.replace(/^\[|\]$/g, "")) !== 0;
}

if (dns.lookup.noLookup !== true) {
  const guarded = function (host, options, callback) {
    if (typeof options === "function") { callback = options; options = {}; }
    if (lookupAllowed(host)) return real.call(this, host, options, callback);
    const err = Object.assign(new Error(`getaddrinfo ENOTFOUND ${host} (${NO_LOOKUP})`), { code: "ENOTFOUND", errno: -3008, syscall: "getaddrinfo", hostname: host });
    process.nextTick(callback, err);
    return {};
  };
  guarded.noLookup = true;
  dns.lookup = guarded;
}
