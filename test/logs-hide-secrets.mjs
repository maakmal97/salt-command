/* test/logs-hide-secrets.mjs: NO SECRET TRAVELS WHERE CLOUDFLARE'S LOGS KEEP IT IN CLEAR (stmt/wire.js, tools/desk-key.mjs; his yes, 27 Dec 2026).
 *
 * Workers Logs keep a request's headers and hide a value by its header's name alone. The desk key and a customer's session stood there in clear.
 * Every key, session and username here is invented. Each check was proved red by its own mutation (test/logs-hide-secrets.mutations.json).
 *   H1  every X- header named in the Workers, the tools and the workflows is one Cloudflare hides, or is on the list below with what it holds
 *   H2  what the two Workers send each other, driven: no secret of either, and no session, under a name it shows, nor in an address
 *   H3  both names are read, and both slots of the desk key; a wrong key, an empty one and a Worker with none are refused
 *   H4  the live socket's word: it opens the socket, holds no token, cannot be made from the store, and opens nothing else
 *   H5  the key replaced: at every single step, and with either Worker a step behind, neither refuses the other; stopped anywhere, a second run
 *       ends the same; the old key is refused at the end; no value is said or put on a command line */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import counter from "../stmt/worker.js";
import { surface, Store } from "./test-surface-harness.mjs";
import { liveSeam } from "./orderbook-harness.mjs";
import * as W from "../stmt/wire.js";
import { mintSession, sessionOfSocket, sessionUser } from "../stmt/orders.js";
import { idOf, liveProof } from "../stmt/signin.js";
import * as K from "../tools/desk-key.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), ".."), J = JSON.stringify;
/* the headers whose value may stand in a log, and what it is */
const SHOWN = {
  "sec-websocket-protocol": "the live socket's word, two hashes and no token (H4)", "cf-connecting-ip": "an address, read for the door's brake",
  "content-type": "a kind", "content-length": "a size", "cache-control": "a rule", "user-agent": "a browser", "origin": "this site", "upgrade": "a kind", "accept": "a kind", "if-none-match": "a digest of what the asker holds", "range": "a size",
  "content-security-policy": "an answer's, no request's", "referrer-policy": "an answer's, no request's", "location": "an answer's, no request's", "retry-after": "an answer's, no request's",
  "x-robots-tag": "an answer's, no request's", "x-content-type-options": "an answer's, no request's", "x-github-api-version": "GitHub's own version",
  "x-stmt-can": "what a page can open, a figure", "x-stmt-head": "whether a poll wants the stamp alone",
  "x-counter-maker-by": "the acting admin's code", "x-desk-admin": "the acting admin's code",
};
/* read and never sent, so an open page and a deploy half landed are still heard: only the files in HEARD may name them */
const OLD = ["x-stmt-desk", "x-stmt-session", "x-stmt-user"];
const HEARD = ["stmt/wire.js", "src/ob/wire.js", "stmt/maintenance.js", "src/ob/maintenance.js", "src/maintenance.js"];
/* THE FIRST OF TWO DEPLOYS sends the old names still, exactly these; the second empties both lists */
const STILL = { page: ["stmt/page.js"], calls: ["Counter x-stmt-desk", "Desk x-stmt-desk", "Desk x-stmt-user"] };

export async function run({ ok }) {
  /* H1 */
  const files = [["src", ".js"], ["src/ob", ".js"], ["stmt", ".js"], ["tools", ".mjs"], ["public", "sw.js"], [".github/workflows", ".yml"]]
    .flatMap(([d, x]) => readdirSync(join(REPO, d)).filter((f) => f.endsWith(x)).map((f) => d + "/" + f));
  const named = {};
  for (const f of files) for (const m of readFileSync(join(REPO, f), "utf8").matchAll(/["'`\s](x-[a-z][a-z0-9-]*[a-z0-9])["'`:]/gi)) (named[m[1].toLowerCase()] ||= new Set()).add(f);
  /* and every name given to a headers object, read or set, whatever it starts with */
  for (const f of files) { const t = readFileSync(join(REPO, f), "utf8"); for (const re of [/headers[.](?:get|set|has|append)[(]\s*["'`]([\w-]+)["'`]/g, /headers\s*[:=]\s*(?:Object[.]assign[(])?\s*[{]([^{}]*)[}]/g]) for (const m of t.matchAll(re)) for (const k of re.source.includes("get|set") ? [m[1]] : [...m[1].matchAll(/(?:^|,)\s*["'`]?([A-Za-z][\w-]*)["'`]?\s*:/g)].map((x) => x[1])) (named[k.toLowerCase()] ||= new Set()).add(f); }
  const shown = Object.keys(named).filter((h) => !W.HIDDEN_NAME.test(h)), odd = shown.filter((h) => !(h in SHOWN) && !OLD.includes(h));
  const unused = Object.keys(SHOWN).filter((h) => !named[h]);
  const oldIn = OLD.flatMap((h) => [...(named[h] || [])]).filter((f) => !HEARD.includes(f));
  ok(files.length > 100 && ["x-salt-key", "x-book-key", "x-push-key", "x-counter-maker-key", "x-stmt-desk-key", "x-stmt-session-token", "x-stmt-auth-user"].every((h) => named[h] && W.HIDDEN_NAME.test(h)) && !odd.length && !unused.length,
    "H1 every header named here is one Cloudflare hides, or is listed with what it holds, and the list holds none that is gone: " + J([odd, unused]));
  ok(J([...new Set(oldIn)]) === J(STILL.page), "H1 the three old names are read in stmt/wire.js, let through maintenance, and named nowhere else: " + J([...new Set(oldIn)]));
  const cf = ["cookie", "Set-Cookie", "Authorization", "cf-access-jwt-assertion", "X-Salt-Key", "client-secret", "X-A-Token"], not = ["X-Stmt-Desk", "X-Stmt-Session", "X-Stmt-User", "Sec-WebSocket-Protocol", "cookies", "Referer"];
  ok(cf.every((h) => W.HIDDEN_NAME.test(h)) && !not.some((h) => W.HIDDEN_NAME.test(h)) && [W.DESK_KEY, W.SESSION, W.ACCOUNT].every((h) => W.HIDDEN_NAME.test(h)), "H1 the rule is Cloudflare's: cookie and set-cookie whole, and auth, jwt, key, secret or token anywhere");

  const s = await surface();
  try {
    /* H3 */
    const req = (h) => new Request("https://x.test/", { headers: h }), D = "first-slot-key-000001", N = "second-slot-key-00001";
    const both = { STMT_DESK_KEY: D, STMT_DESK_KEY_NEXT: N }, one = { STMT_DESK_KEY: D };
    const h3 = [W.deskKeyOk(req({ "X-Stmt-Desk-Key": D }), one), W.deskKeyOk(req({ "X-Stmt-Desk": D }), one), W.deskKeyOk(req({ "X-Stmt-Desk-Key": N }), both), W.deskKeyOk(req({ "X-Stmt-Desk-Key": D }), both),
      W.deskKeyOk(req({ "X-Stmt-Desk-Key": N }), one), W.deskKeyOk(req({ "X-Stmt-Desk-Key": D.slice(0, -1) + "2" }), one), W.deskKeyOk(req({ "X-Stmt-Desk-Key": "" }), {}), W.deskKeyOk(req({}), {}), W.deskKeyOk(req({}), both), W.deskKeyOk(req({ "X-Stmt-Desk-Key": "undefined" }), {})];
    ok(J(h3) === J([true, true, true, true, false, false, false, false, false, false]), "H3 either name and either slot is taken; another key, one letter off, none, and a Worker with none set are not: " + J(h3));
    const sent = (env, u) => Object.values(W.deskHeaders(env, u));
    ok(J([sent(one), sent(both), sent({ ...both, STMT_DESK_SEND: "next" }), sent({ ...one, STMT_DESK_SEND: "next" }), sent(one, "aaaa-2222")]) === J([[D], [D], [N], [D], [D, "aaaa-2222"]]), "H3 the first slot is sent, and the second only when it is there and asked for");
    const old = s.env.STMT_DESK_KEY, desk = async (h) => (await counter.fetch(new Request("https://c.test/desk/bulletin", { headers: h }), s.env)).status, tokA = await mintSession(s.env, "aaaa-2222", "password");
    const roads = [await desk({ "X-Stmt-Desk": old }), await desk({ "X-Stmt-Desk-Key": old }), await desk({ "X-Stmt-Desk-Key": "no" }), await sessionUser(req({ "X-Stmt-Session": tokA }), s.env), await sessionUser(req({ "X-Stmt-Session-Token": tokA }), s.env), await sessionUser(req({}), s.env)];
    const askRev = async (h, e = s.deskEnv) => (await s.desk.fetch(new Request("https://d.test/stmt/rev", { headers: h }), e, {})).status, two = { ...s.deskEnv, STMT_DESK_KEY_NEXT: N };
    const revs = [await askRev({ "X-Stmt-Desk-Key": old }), await askRev({ "X-Stmt-Desk": old }), await askRev({ "X-Stmt-Desk-Key": N }, two), await askRev({ "X-Stmt-Desk-Key": N }), await askRev({}), await askRev({ "X-Stmt-Desk-Key": "" }, { ...s.deskEnv, STMT_DESK_KEY: "" })];
    ok(revs.slice(0, 3).every((x) => x !== 401) && J(revs.slice(3)) === "[401,401,401]", "H3 and on the Desk's one road to the Counter, under either name and with either slot: " + J(revs));
    ok(J(roads) === J([200, 200, 401, "aaaa-2222", "aaaa-2222", ""]), "H3 on the Counter's own roads, the desk key and a session under either name: " + J(roads));

    const { MACHINE: MC } = await import("../stmt/maintenance.js"), { MACHINE: MD } = await import("../src/maintenance.js");
    ok([MC, MD].every((m) => m.headers.includes(W.DESK_KEY.toLowerCase()) && m.headers.includes("x-stmt-desk")), "H3 and maintenance lets the two Workers through to each other under either name");

    /* H4 */
    const rec = JSON.parse(s.store.values.get("sess:" + await idOf(tokA))), word = "s." + await idOf(tokA) + "." + await liveProof(tokA);
    const w4 = [await sessionOfSocket(s.env, word), await sessionOfSocket(s.env, "s." + await idOf(tokA) + "." + rec.live), await sessionOfSocket(s.env, "s." + await idOf(tokA) + "." + await idOf(tokA)), await sessionOfSocket(s.env, tokA), await sessionOfSocket(s.env, ""), await sessionUser(req({ "X-Stmt-Session-Token": word }), s.env), await sessionUser(req({ "X-Stmt-Session-Token": word.split(".")[1] }), s.env)];
    ok(J(w4) === J(["aaaa-2222", "", "", "", "", "", ""]) && !word.includes(tokA) && /^[\w.]+$/.test(word), "H4 the word opens a socket for its own account, holds no token, is not what the store keeps, and opens no road: " + J(w4));
    s.store.values.set("sess:" + "a".repeat(64), J({ u: "bbbb-3333", how: "password", at: "x" }));
    const made = liveSeam(s.harness.book), up = (p, e = {}) => counter.fetch(new Request("https://c.test/live", { headers: { Upgrade: "websocket", Origin: "https://c.test", "Sec-WebSocket-Protocol": p, ...e } }), s.env).then((r) => r.status);
    const sock = [await up("stmt, " + word), await up("stmt, " + tokA), await up("stmt, s." + "a".repeat(64) + "." + "b".repeat(64)), await up("stmt, " + word.slice(0, -1) + (word.endsWith("0") ? "1" : "0")), await up("stmt, " + word + ", x")];
    ok(sock[0] === 200 && sock[1] === 200 && J(sock.slice(2)) === "[401,401,401]" && made.length === 2 && made.every((ws) => ws.att.u === "aaaa-2222"), "H4 at the handshake the word and an older page's token open it, and a session with no word kept, a wrong proof and a third part do not: " + J([sock, made.length]));
  } finally { s.close(); }

  /* H2 */
  await sending(ok);

  /* H5 */
  await replacing(ok);
}

/* every call the Desk makes to the Counter and the Counter to the Desk, seen as Cloudflare logs it */
async function sending(ok) {
  const SECRET = { STMT_DESK_KEY: "desk-secret-7f3a", COUNTER_MAKER_KEY: "maker-secret-91bc", STMT_MASTER: "master-secret-22de", SALT_WRITE_KEY: "write-secret-5510", SALT_BOOK_KEY: "book-secret-8812", STMT_HANDOVER_KEY: "handover-secret-3301" };
  const seen = [], note = (to, answer) => async (url, init) => { const r = new Request(url, init); seen.push({ to, url: r.url, headers: [...r.headers] }); return answer ? answer(r) : Response.json({ ok: true, lines: [], orders: [] }); };
  const site = { fetch: note("Counter") }, O = await import("../src/orders.js"), B = await import("../src/backup.js"), SH = await import("../src/shadow.js"), { Book } = await import("../src/book.js"), { objectState } = await import("./orderbook-harness.mjs");
  const env = { ...SECRET, STMT_SITE: site, SALT_QUEUE: new Store() }, quiet = async (f) => { const l = console.log, e = console.error; console.log = console.error = () => {}; try { return await f(); } catch (x) { return null; } finally { console.log = l; console.error = e; } };
  await quiet(() => O.bulletinRelay(env, "GET"));
  const n1 = seen.length; await quiet(() => new Book(objectState(), env).ringCounter({ kind: "order" }, {}));
  const n2 = seen.length; await quiet(() => B.runOrderExport({ ...env, BACKUP: {}, BACKUP_PUBLIC_JWK: B_JWK }, new Date()));
  const n3 = seen.length; await quiet(() => SH.runShadow({ ...env, ORDER_HOME: "shadow", BOOK: { idFromName: (n) => n, get: () => ({ fetch: async () => Response.json({ ok: true }) }) } }));
  const n4 = seen.length;
  /* the Counter asking the Desk, on a customer's open */
  const st = new Store(), tok = "customer-session-token-000001"; await st.put("sess:" + await idOf(tok), J({ u: "aaaa-2222", how: "password", at: "x" })); await st.put("u:aaaa-2222", J({ u: "aaaa-2222", issued: "2026-12-01", wrap: { v: 2 }, env: { v: 2 }, seal: { kid: "k", v: 2, iv: "i", ct: "c" } }));
  const cenv = { ...SECRET, STMT: st, DESK: { fetch: note("Desk", async () => Response.json({ ok: true, id: "0123456789abcdef.1" })) } };
  await quiet(() => counter.fetch(new Request("https://c.test/account", { headers: { [W.SESSION]: tok, "X-Stmt-Can": "3" } }), cenv));
  const n5 = seen.length, values = Object.values(SECRET).concat(tok, "aaaa-2222");
  const clear = seen.flatMap((q) => q.headers.filter(([k, v]) => !W.HIDDEN_NAME.test(k) && values.some((x) => v.includes(x))).map(([k]) => q.to + " " + k).concat(values.some((x) => q.url.includes(x)) ? [q.to + " address"] : []));
  ok(n1 > 0 && n2 > n1 && n3 > n2 && n4 > n3 && n5 > n4 && seen.every((q) => q.headers.some(([, v]) => v === SECRET.STMT_DESK_KEY)) && seen[n5 - 1].headers.some(([, v]) => v === "aaaa-2222"),
    "H2 the relay, the ring, the hourly dump, the nightly check and an open's question each carry the desk key: " + J([n1, n2, n3, n4, n5]));
  ok(J([...new Set(clear)].sort()) === J(STILL.calls), "H2 and nothing secret, no session and no username, under a name the logs show or in an address: " + J([...new Set(clear)]));
}
const B_JWK = J({ kty: "EC", crv: "P-256", x: "axfR8uEsQkf4vOblY6RA8ncDfYEt6zOg9KE5RdiYwpY", y: "T-NC4v4af5uO5-tKfA-eFivOM1drMV7Oy7ZAaDe_UfU" });

/* two Workers' secrets, as Cloudflare keeps them: each command moves one Worker by one */
async function replacing(ok) {
  const env = () => [{ STMT_DESK_KEY: "the-old-key" }, { STMT_DESK_KEY: "the-old-key" }], takes = (a, b) => W.deskKeyOk(new Request("https://x.test/", { headers: W.deskHeaders(a) }), b);
  const world = (w, stopAt = Infinity) => {
    const log = [], refused = []; let n = 0, was = w.map((x) => ({ ...x }));
    const run = (args, input) => {
      const i = args.includes("-c") ? 1 : 0;
      log.push({ args: args.join(" "), input });
      if (args[1] === "list") return { code: 0, out: "a word first\n" + J(Object.keys(w[i]).map((name) => ({ name, type: "secret_text" }))) };
      if (++n > stopAt) return { code: 1, out: "", said: "stopped here" };
      was = w.map((x) => ({ ...x }));
      if (args[1] === "put") w[i][args[2]] = input; else delete w[i][args[2]];
      /* each Worker as it is, or as it was before this command, against the other either way */
      for (const a of [w[0], was[0]]) for (const b of [w[1], was[1]]) { if (!takes(a, b)) refused.push(n + ": the Counter refuses the Desk"); if (!takes(b, a)) refused.push(n + ": the Desk refuses the Counter"); }
      return { code: 0, out: "" };
    };
    return { run, log, refused, said: [], steps: () => n };
  };
  let m = 0; const opts = (x, w, said = x.said) => ({ run: x.run, mint: () => "minted-" + (++m), sleep: async () => { said.push("wait"); }, say: (l) => said.push(l), prove: async (key) => (W.deskKeyOk(new Request("https://x.test/", { headers: { [W.DESK_KEY]: key } }), w[1]) ? 200 : 401) });
  const w = env(), x = world(w), r = await K.replace(opts(x, w));
  ok(r.ok && !x.refused.length && x.steps() === 10 && w.every((e) => J(Object.keys(e)) === '["STMT_DESK_KEY"]') && w[0].STMT_DESK_KEY === w[1].STMT_DESK_KEY && w[0].STMT_DESK_KEY !== "the-old-key" && x.said.filter((l) => l === "wait").length === 5,
    "H5 ten commands, one Worker at a time, and neither refuses the other at any of them, each step waited for: " + J([r.said, x.refused.slice(0, 3), x.steps()]));
  ok(w.every((e) => !W.deskKeyOk(new Request("https://x.test/", { headers: { "X-Stmt-Desk": "the-old-key" } }), e)), "H5 and the old key is refused by both, under its old name too");
  const ends = []; for (let k = 0; k < 10; k++) { const v = env(), a = world(v, k), one = await K.replace(opts(a, v)), b = world(v), two = await K.replace(opts(b, v)); ends.push(!one.ok && /Run it again/.test(one.said) && two.ok && !a.refused.length && !b.refused.length && v[0].STMT_DESK_KEY === v[1].STMT_DESK_KEY && v.every((e) => Object.keys(e).length === 1 && e.STMT_DESK_KEY !== "the-old-key")); }
  ok(ends.every(Boolean), "H5 stopped before any of the ten, a second run goes on to the same end and nothing is refused on the way: " + J(ends));
  /* stopped twice, three times: what two stopped runs leave need not be one run's state (Fable's F1) */
  let tried = 0; const wrong = [];
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) for (let k = 0; k <= 10; k += 5) {
    const v = env(), runs = [world(v, i), world(v, j), world(v, k), world(v)]; let end;
    for (const a of runs) end = await K.replace(opts(a, v));
    tried++; if (!end.ok || runs.some((a) => a.refused.length) || v[0].STMT_DESK_KEY !== v[1].STMT_DESK_KEY || v[0].STMT_DESK_KEY === "the-old-key") wrong.push([i, j, k]);
  }
  ok(tried === 363 && !wrong.length, "H5 nor stopped twice or three times, at any of the ten, does either refuse the other: " + J([tried, wrong.slice(0, 4)]));
  const text = x.said.join("\n") + x.log.map((l) => l.args).join("\n") + r.said;
  ok(!/minted-|the-old-key/.test(text) && x.log.some((l) => /^minted-/.test(l.input || "")), "H5 no value is said, or put on a command line");
  const odd = [{ STMT_DESK_KEY: "k", STMT_DESK_SEND: "next" }, { STMT_DESK_KEY: "k" }], none = [{ STMT_DESK_KEY: "k" }, {}], o = world(odd), z = world(none), shut = await K.replace({ ...opts(x, w), run: () => ({ code: 1, out: "", said: "no login" }) });
  const ro = await K.replace(opts(o, odd)), rz = await K.replace(opts(z, none)), dead = await K.replace({ ...opts(world(env()), env()), prove: async () => 401 });
  ok(!ro.ok && !rz.ok && o.steps() === 0 && z.steps() === 0 && !shut.ok && /did not list/.test(shut.said) && !dead.ok && /answered the new key 401/.test(dead.said), "H5 a state it does not know, a Worker with no key, a list that fails and a proof that fails are each said, and the first three touch nothing: " + J([ro.said, rz.said, shut.said, dead.said]));
}
