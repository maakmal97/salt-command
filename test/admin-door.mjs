/* test/admin-door.mjs: THE WAY INTO SALT ADMIN IS THE COUNTER'S OWN DOOR (stmt/admins.js).
 *
 * An admin is an ordinary Counter account whose code is an admin code and whose tier (1 the owner, 2 staff) is filed in
 * statements/_admins.json. Each check observes the real roads (the Counter Worker in node, the publish's plan, the customer's page
 * in jsdom) and was proved red by its own mutation (test/admin-door.mutations.json). Every code, username and password is invented.
 *   1  the admins file is checked: an admin code's shape, a tier of 1 or 2, one owner at most
 *   2  the publish marks an admin account's tier on its record in the clear, and no other account's
 *   3  /admin/enter: no session 401, a customer 403, staff 403 "not set up", the owner a key for this browser, set as an HttpOnly
 *      cookie on /all alone and filed only as its hash, with a pointer under the account so Sign out everywhere ends it
 *   4  ADMIN_DOOR off: /all opens on Access alone, as before
 *   5  ADMIN_DOOR on: Access alone is sent to the Counter's door (/all) or refused (every road under it); the key alone is refused;
 *      both open; an account no longer the owner's loses the door
 *   6  an admin account trades nothing: Place, a claim and a quote are refused it, and a customer's are not
 *   7  Leave ends the key and clears the cookie
 *   8  the page: This device carries Salt Admin for an admin account and not for a customer; at /admin an admin account goes on by
 *      itself, and staff are told it is not set up yet
 *  10  his pick, "Both apps lock each open": a passkey's session mints the key as the password's does; the key's record is
 *      filed once for twelve hours and its liveness for five minutes, renewed at /all/keep while his page is in view, never past twelve hours
 *      from the sign-in; a keep never writes back a record Leave deleted; his page is told the door is on */
import { webcrypto } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import counter from "../stmt/worker.js";
import { Store } from "./maker-order-controls.mjs";
import { mintSession } from "../stmt/orders.js";
import { adminMap, ADMIN_COOKIE, ADMIN_CODE_RE } from "../stmt/admins.js";
import { idOf, devPrefix } from "../stmt/signin.js";
import { orderBook } from "./orderbook-harness.mjs";
import { signIns } from "./signins-harness.mjs";
const BUILD = "d".repeat(16);

export async function run({ ok, pageWork }) {
  /* ---- 1 ---- */
  {
    const bad = [["a customer code", { "CA10-KUL": 1 }], ["tier 4", { "AA10-KUL": 4 }], ["a tier as text", { "AA10-KUL": "1" }],
      ["two owners", { "AA10-KUL": 1, "AB7-PJ": 1 }], ["a list", ["AA10-KUL"]]];
    const refused = bad.filter(([, v]) => { try { adminMap(v); return false; } catch (e) { return true; } });
    let good = {}; try { good = adminMap({ "AA10-KUL": 1, "AB7-PJ": 2, "AC4-SEN": 3 }); } catch (e) { /* the check below says so */ }
    ok(refused.length === bad.length && good["AA10-KUL"] === 1 && good["AB7-PJ"] === 2 && good["AC4-SEN"] === 3,
      "the admins file takes admin codes at tier 1, 2 or 3 (staff stopped) with one owner, and refuses " + refused.map((b) => b[0]).join(", "));
  }

  /* ---- 2 ---- */
  {
    const { planPublish } = await import("../tools/stmt-publish.mjs");
    const root = mkdtempSync(join(tmpdir(), "admin-door-"));
    try {
      mkdirSync(join(root, "2026-09", "_kv"), { recursive: true });
      const rec = (u) => ({ u, issued: "2026-09-01", wrap: { salt: "s", iv: "i", ct: "c" }, env: { iv: "i", ct: "c" } });
      for (const u of ["aaaa-bbbb", "cccc-dddd", "eeee-ffff"]) writeFileSync(join(root, "2026-09", "_kv", u + ".json"), JSON.stringify(rec(u)));
      writeFileSync(join(root, "_users.json"), JSON.stringify({ "AX9-ZZZ": "aaaa-bbbb", "AY3-QQ": "cccc-dddd", "CX9-ZZZ": "eeee-ffff" }));
      writeFileSync(join(root, "_admins.json"), JSON.stringify({ "AX9-ZZZ": 1, "AY3-QQ": 2 }));
      const plan = await planPublish(root, null, new Date(), [], null, null, null, {});
      const put = (u) => JSON.parse((plan.puts.find((x) => x.key === "u:" + u) || { value: "{}" }).value);
      ok(put("aaaa-bbbb").admin === 1 && put("cccc-dddd").admin === 2 && put("eeee-ffff").admin === undefined,
        "the publish marks the owner's record tier 1 and staff's tier 2, and a customer's not at all: " + JSON.stringify([put("aaaa-bbbb").admin, put("cccc-dddd").admin, put("eeee-ffff").admin]));
      writeFileSync(join(root, "_admins.json"), JSON.stringify({ "AY3-QQ": 2 }));
      let missingTier = false;
      try { await planPublish(root, null, new Date(), [], null, null, null, {}); } catch (e) { missingTier = /has no tier/.test(e.message); }
      writeFileSync(join(root, "_admins.json"), JSON.stringify({ "AX9-ZZZ": 1, "AY3-QQ": 2, "AZ2-QQ": 2 }));
      let missingUser = false;
      try { await planPublish(root, null, new Date(), [], null, null, null, {}); } catch (e) { missingUser = /has no account/.test(e.message); }
      writeFileSync(join(root, "_admins.json"), JSON.stringify({ "AX9-ZZZ": 1, "AY3-QQ": 2 }));
      rmSync(join(root, "2026-09", "_kv", "aaaa-bbbb.json"));
      let missingRecord = false;
      try { await planPublish(root, null, new Date(), [], null, null, null, {}); } catch (e) { missingRecord = /no publishable account record/.test(e.message); }
      ok(missingTier && missingUser && missingRecord,
        "publish refuses an admin code without a tier, a tier without an account, and an account without a publishable record");
    } finally { rmSync(root, { recursive: true, force: true }); }
  }

  /* ---- 2b: the keyed publish, as CI runs it (sealed under an invented key), seals nothing of the book for an admin code ---- */
  {
    const { planPublish } = await import("../tools/stmt-publish.mjs");
    const { pricingSnapshot } = await import("../tools/book.mjs");
    const { openMaster } = await import("../tools/payload.mjs");
    const C = await import("../tools/stmt-crypto.mjs");
    const { w } = await openMaster();
    const snap = pricingSnapshot(w);
    const realUsers = JSON.parse(readFileSync(new URL("../statements/_users.json", import.meta.url), "utf8"));
    const cust = Object.keys(realUsers).find((c) => !ADMIN_CODE_RE.test(c) && snap.byProduct.salt.cards && snap.byProduct.salt.cards[c]);
    const ADM = "AA10-KUL", admU = "awna-aaaa", custU = realUsers[cust], pw = "abcd-efgh-jkmn-pqrs", fixKey = "fixture-key-2b";
    const build = async (withAdmin) => {
      const root = mkdtempSync(join(tmpdir(), "admin-door-k-"));
      try {
        mkdirSync(join(root, "2026-09", "_kv"), { recursive: true });
        const users = { [cust]: custU }; if (withAdmin) users[ADM] = admU;
        writeFileSync(join(root, "_users.json"), JSON.stringify(users));
        if (withAdmin) writeFileSync(join(root, "_admins.json"), JSON.stringify({ [ADM]: 1 }));
        for (const u of Object.values(users)) {
          const ck = await C.contentKey(fixKey, u);
          writeFileSync(join(root, "2026-09", "_kv", u + ".json"), JSON.stringify({ u, issued: "2026-09-01", verifier: await C.makeVerifier(pw),
            wrap: await C.wrapKey(pw, ck), env: await C.encryptWith(ck, JSON.stringify({ statements: [] })) }));
        }
        const cards = { [cust]: { at: "x", rows: [] }, [ADM]: { at: "x", rows: [] } };
        const plan = await planPublish(root, fixKey, new Date("2026-09-03T06:20:00Z"), [], null, snap, null, { buildId: "d".repeat(16), cards });
        const rec = async (u) => {
          const p = plan.puts.find((x) => x.key === "u:" + u); if (!p) return null;
          const v = JSON.parse(p.value), ck = await C.contentKey(fixKey, u), open = async (x) => (x ? JSON.parse(await C.decryptWith(ck, x)) : null);
          return { v, live: await open(v.live), prices: await open(v.prices), card: await open(v.card) };
        };
        return { admin: withAdmin ? await rec(admU) : null, cust: await rec(custU) };
      } finally { rmSync(root, { recursive: true, force: true }); }
    };
    const [a, b] = [await build(true), await build(false)];
    const strip = (r) => JSON.stringify({ k: Object.keys(r.v).sort(), live: r.live, prices: r.prices, card: r.card });
    ok(!!a.admin && a.admin.v.admin === 1 && !a.admin.v.prices && !a.admin.v.card && !a.admin.v.live && !!a.admin.v.env && !!a.admin.v.wrap,
      "the keyed publish carries an admin code's account bundle and tier 1, and seals it no price list, card or live statement: " + (a.admin ? Object.keys(a.admin.v).join(",") : "no record"));
    ok(!!a.cust.prices && !!a.cust.card && strip(a.cust) === strip(b.cust),
      "and a customer's sealed live statement, price list and card in the same keyed run read the same with the admin there as without it");
  }

  /* ---- the Worker ---- */
  const store = new Store(), team = "door-fixture", audience = "door-audience", kid = "door-key";
  const signing = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const publicKey = await webcrypto.subtle.exportKey("jwk", signing.publicKey);
  const obk = orderBook({});
  const envOff = { ORDERBOOK: obk.ns, STMT: store, SIGNINS: signIns(store), ACCESS_TEAM: team, ACCESS_AUD: audience, STMT_MASTER: "door-local-master", ADMIN_DOOR: "" };
  const envOn = Object.assign({}, envOff, { ADMIN_DOOR: "1" });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url) === "https://" + team + ".cloudflareaccess.com/cdn-cgi/access/certs") return Response.json({ keys: [{ ...publicKey, kid }] });
    throw new Error("Unexpected door fixture request: " + url);
  };
  try {
    const header = Buffer.from(JSON.stringify({ alg: "RS256", kid })).toString("base64url");
    const claims = Buffer.from(JSON.stringify({ iss: "https://" + team + ".cloudflareaccess.com", aud: [audience], email: "maakmal97@icloud.com",
      exp: Math.floor(Date.now() / 1000) + 600 })).toString("base64url");
    const jwt = header + "." + claims + "." + Buffer.from(await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", signing.privateKey,
      new TextEncoder().encode(header + "." + claims))).toString("base64url");
    const call = (env, path, { method = "GET", session, access, cookie, body } = {}) => counter.fetch(new Request("https://counter.fixture.test" + path, {
      method, redirect: "manual", headers: { "content-type": "application/json", ...(session ? { "X-Stmt-Session": session } : {}), ...(access ? { "cf-access-jwt-assertion": jwt } : {}),
        ...(cookie ? { cookie: ADMIN_COOKIE + "=" + cookie } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), env, { waitUntil() {} });
    const OWNER = "awna-aaaa", STAFF = "stfa-aaaa", CUST = "cusa-aaaa";
    const cryptoTools = await import("../tools/stmt-crypto.mjs");
    const password = "abcd-efgh-jkmn-pqrs", content = await cryptoTools.contentKey("fixture-key", OWNER);
    const ownerRecord = { u: OWNER, admin: 1, verifier: await cryptoTools.makeVerifier(password),
      wrap: await cryptoTools.wrapKey(password, content), env: await cryptoTools.encryptWith(content, JSON.stringify({ statements: [] })) };
    await store.put("u:" + OWNER, JSON.stringify(ownerRecord));
    await store.put("u:" + STAFF, JSON.stringify({ u: STAFF, admin: 2 }));
    await store.put("u:" + CUST, JSON.stringify({ u: CUST }));
    const open = await call(envOff, "/open", { method: "POST", body: { u: OWNER, password } });
    const opened = await open.json();
    let sOwner = opened.session;
    const sStaff = await mintSession(envOff, STAFF, "password"), sCust = await mintSession(envOff, CUST, "password");

    /* ---- 3 ---- */
    const enter = (session) => call(envOff, "/admin/enter", { method: "POST", session, body: {} });
    const [none, cust, staff, own] = [await enter(null), await enter(sCust), await enter(sStaff), await enter(sOwner)];
    const [jc, js, jo] = [await cust.json(), await staff.json(), await own.json()], setStaff = staff.headers.get("set-cookie") || "";
    const set = own.headers.get("set-cookie") || "", key = (/^salt_adm=([A-Za-z0-9_-]{32});/.exec(set) || [])[1] || "";
    const filed = key ? await store.get("adm:" + (await idOf(key)), "json") : null;
    const raw = [...store.values.keys()].some((k) => key && k.includes(key)) || [...store.values.values()].some((v) => key && String(v).includes(key));
    const ptr = [...store.values.keys()].filter((k) => k.startsWith(devPrefix(OWNER))).map((k) => JSON.parse(store.values.get(k))).find((p) => /^adm:/.test(p.key));
    ok(none.status === 401 && cust.status === 403 && jc.code === "adminNot" && staff.status === 200 && js.go === "/staff" && /^salt_stf=[A-Za-z0-9_-]{32}; Path=\/staff;/.test(setStaff) && /HttpOnly/.test(setStaff) && /Secure/.test(setStaff)
      && /SameSite=Strict/.test(setStaff) && !/salt_adm/.test(setStaff) && own.status === 200 && jo.go === "/all"
      && /; Path=\/all;/.test(set) && /HttpOnly/.test(set) && /Secure/.test(set) && /SameSite=Lax/.test(set) && !!filed && filed.u === OWNER && filed.tier === 1 && !raw && !!ptr,
      "/admin/enter gives the owner's session alone the key to /all, an HttpOnly cookie on /all filed only as its hash with a pointer under the account; staff are given one on /staff alone (22 Dec 2026); no session and a customer are refused: "
      + JSON.stringify([none.status, cust.status, jc.code, staff.status, js.go, own.status, set.replace(key, "<key>"), !!filed, raw, !!ptr]));
    const otherWays = [];
    for (const how of ["remembered", "link", "handover"]) {
      const session = await mintSession(envOff, OWNER, how);
      otherWays.push((await enter(session)).status);
    }
    const byPasskey = await enter(await mintSession(envOff, OWNER, "passkey"));
    ok(open.status === 200 && !!sOwner && opened.adminLabel === "Salt Admin" && otherWays.every((status) => status === 401)
      && byPasskey.status === 200 && /^salt_adm=[A-Za-z0-9_-]{32};/.test(byPasskey.headers.get("set-cookie") || ""),
      "the owner's password or passkey open mints an admin key (19 Dec 2026), and remembered, link or handover sessions do not: "
      + JSON.stringify([byPasskey.status, otherWays]));
    const failing = new Store(), envFail = Object.assign({}, envOff, { STMT: failing, SIGNINS: signIns(failing) });
    await failing.put("u:" + OWNER, JSON.stringify({ u: OWNER, admin: 1 }));
    const failSession = await mintSession(envFail, OWNER, "password");
    const put = failing.put.bind(failing);
    failing.put = async (k, ...args) => { if (k.startsWith(devPrefix(OWNER))) throw new Error("pointer unavailable"); return put(k, ...args); };
    let pointerFailed = false;
    try { await call(envFail, "/admin/enter", { method: "POST", session: failSession, body: {} }); } catch (e) { pointerFailed = true; }
    ok(pointerFailed && ![...failing.values.keys()].some((k) => k.startsWith("adm:")),
      "a failed revocation pointer cannot issue an admin key");

    /* ---- 4 ---- */
    const offPage = await call(envOff, "/all", { access: true });
    ok(offPage.status === 200 && /text\/html/.test(offPage.headers.get("content-type") || ""), "with ADMIN_DOOR off, /all opens on Access alone as before: " + offPage.status);
    /* face or fingerprint's roads for a phone whose passkey store gives no secret stand inside /all's gate */
    const bioNone = await call(envOff, "/all/bio/challenge", { method: "POST", body: {} }), bioRead = await call(envOff, "/all/bio/challenge", { access: true });
    const bioPast = await call(envOff, "/all/bio/challenge", { method: "POST", access: true, body: {} }), bioJ = await bioPast.json().catch(() => ({}));
    const bioDoor = await call(envOn, "/all/bio/challenge", { method: "POST", access: true, body: {} });
    ok(bioNone.status === 401 && bioRead.status === 405 && bioPast.status === 200 && bioJ.ok === true && typeof bioJ.challenge === "string" && bioDoor.status === 401,
      "face or fingerprint's roads are under /all's gate: refused without Access, and with ADMIN_DOOR on without the door's key; past it, POST alone, and a challenge is minted: "
      + JSON.stringify([bioNone.status, bioRead.status, bioPast.status, bioDoor.status]));
    /* the save's challenge names the owner's own Counter passkeys, read off the roster's tier 1 admin code and that
       account's pointers; a staff code beside it, a customer's code and another account's passkey are not named. Put back after, so nothing later reads them. */
    const OWN_CID = "ownerCounterPasskey01", STAFF_CID = "staffCounterPasskey01";
    await store.put("roster", JSON.stringify([{ code: "AYY8-TST", username: STAFF }, { code: "CX1-ZED", username: CUST }, { code: "AZZ9-TST", username: OWNER }]));
    await store.put(devPrefix(OWNER) + "pkfixture", JSON.stringify({ key: "pk:fixture-owner", how: "passkey", cid: OWN_CID, at: "" }));
    await store.put(devPrefix(STAFF) + "pkfixture", JSON.stringify({ key: "pk:fixture-staff", how: "passkey", cid: STAFF_CID, at: "" }));
    const bioOwn = await call(envOff, "/all/bio/challenge", { method: "POST", access: true, body: { counter: true } }), bioOwnJ = await bioOwn.json().catch(() => ({}));
    await store.put("roster", JSON.stringify([{ code: "AYY8-TST", username: STAFF }]));
    const bioNoOwn = await call(envOff, "/all/bio/challenge", { method: "POST", access: true, body: { counter: true } }), bioNoOwnJ = await bioNoOwn.json().catch(() => ({}));
    await store.delete("roster"); await store.delete(devPrefix(OWNER) + "pkfixture"); await store.delete(devPrefix(STAFF) + "pkfixture");
    ok(bioOwn.status === 200 && JSON.stringify(bioOwnJ.ids) === JSON.stringify([OWN_CID]) && bioOwnJ.code === "AZZ9-TST" && typeof bioOwnJ.challenge === "string"
      && bioNoOwn.status === 409 && bioNoOwnJ.code === "bioNoOwner",
      "the save's challenge names the passkeys of the roster's tier 1 admin account alone, and its code; with no tier 1 account on the roster it is refused: "
      + JSON.stringify([bioOwn.status, bioOwnJ.ids, bioOwnJ.code, bioNoOwn.status, bioNoOwnJ.code]));
    /* the owner saves a passkey on the Counter (/passkey/new, /passkey/save); a second save under
       that credential id with another key is refused, so the Counter's record keeps the first key; Salt Admin links a phone with that passkey and opens with it;
       another key's signature opens nothing, nor does the first key once another stands in the Counter's record (written straight to the store here); and the
       Counter's own passkey road refuses a challenge minted for Salt Admin's names. Everything put in the store is taken out after. */
    const nodeCrypto = await import("node:crypto");
    const b64url = (x) => Buffer.from(x).toString("base64url"), HOSTX = "counter.fixture.test";
    const rpH = nodeCrypto.createHash("sha256").update(HOSTX).digest();
    const cdOf = (type, ch) => Buffer.from(JSON.stringify({ type, challenge: ch, origin: "https://" + HOSTX, crossOrigin: false }));
    const rawId = webcrypto.getRandomValues(new Uint8Array(16)), cid = b64url(rawId), pkK = "pk:" + (await idOf(cid));
    const pairA = nodeCrypto.generateKeyPairSync("ec", { namedCurve: "P-256" }), pairB = nodeCrypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
    const spkiOf = (pair) => b64url(pair.publicKey.export({ type: "spki", format: "der" }));
    const devWrap = { v: 3, iv: b64url(webcrypto.getRandomValues(new Uint8Array(12))), ct: b64url(webcrypto.getRandomValues(new Uint8Array(48))) };
    const saveWith = async (pair) => {
      const nw = await (await call(envOff, "/passkey/new", { method: "POST", session: sOwner, body: {} })).json().catch(() => ({}));
      const ad = Buffer.concat([rpH, Buffer.from([0x45, 0, 0, 0, 0]), Buffer.alloc(16), Buffer.from([0, rawId.length]), Buffer.from(rawId), Buffer.from([0xa0])]);
      const r = await call(envOff, "/passkey/save", { method: "POST", session: sOwner, body: { challenge: nw.challenge, id: cid, clientData: b64url(cdOf("webauthn.create", nw.challenge)),
        authData: b64url(ad), spki: spkiOf(pair), alg: -7, wrap: devWrap } });
      return r.status;
    };
    const assertWith = (pair, ch) => {
      const ad = Buffer.concat([rpH, Buffer.from([0x05, 0, 0, 0, 1])]), cd = cdOf("webauthn.get", ch);
      return { challenge: ch, id: cid, clientData: b64url(cd), authData: b64url(ad), sig: b64url(nodeCrypto.sign("sha256", Buffer.concat([ad, nodeCrypto.createHash("sha256").update(cd).digest()]), pair.privateKey)) };
    };
    const bioCall = async (op, body) => { const r = await call(envOff, "/all/bio/" + op, { method: "POST", access: true, body }); return { status: r.status, j: await r.json().catch(() => ({})) }; };
    const bioFresh = async () => (await bioCall("challenge", {})).j.challenge;
    await store.put("roster", JSON.stringify([{ code: "AZZ9-TST", username: OWNER }]));
    const firstSave = await saveWith(pairA), swapSave = await saveWith(pairB), pkRec = await store.get(pkK, "json");
    const asked = await bioCall("challenge", { counter: true });
    const linked = await bioCall("link", assertWith(pairA, asked.j.challenge));
    const openedA = await bioCall("open", { ...assertWith(pairA, await bioFresh()), phone: linked.j.phone });
    const forged = await bioCall("open", { ...assertWith(pairB, await bioFresh()), phone: linked.j.phone });
    await store.put(pkK, JSON.stringify({ ...pkRec, spki: spkiOf(pairB) }));
    const swapped = await bioCall("open", { ...assertWith(pairB, await bioFresh()), phone: linked.j.phone });
    await store.put(pkK, JSON.stringify(pkRec));
    const crossOpen = await call(envOff, "/passkey/open", { method: "POST", body: assertWith(pairA, await bioFresh()) }), crossJ = await crossOpen.json().catch(() => ({}));
    await store.delete("roster");
    for (const k of [...store.values.keys()]) {
      const v = store.values.get(k);
      if (/^(pk|pkd|abiop|pkc):/.test(k) || (k.startsWith(devPrefix(OWNER)) && /"key":"pk:/.test(String(v)))) await store.delete(k);
    }
    ok(firstSave === 200 && swapSave !== 200 && !!pkRec && pkRec.spki === spkiOf(pairA) && JSON.stringify(asked.j.ids) === JSON.stringify([cid])
      && linked.status === 200 && typeof linked.j.phone === "string" && openedA.status === 200 && openedA.j.share === linked.j.share
      && forged.status === 403 && !forged.j.share && swapped.status === 404 && swapped.j.code === "bioGone" && !swapped.j.share
      && crossOpen.status !== 200 && !crossJ.session && !crossJ.share,
      "through the Worker: a second Counter save of one passkey with another key is refused; Salt Admin links a phone with the owner's Counter passkey and opens with it; "
      + "another key's signature opens nothing, nor does another key put in the Counter's record after; the Counter's passkey road refuses Salt Admin's challenge: "
      + JSON.stringify([firstSave, swapSave, asked.j.ids && asked.j.ids.length, linked.status, openedA.status, forged.status, swapped.status, swapped.j.code, crossOpen.status]));

    /* ---- 5 ---- */
    const accessOnly = await call(envOn, "/all", { access: true }), keyOnly = await call(envOn, "/all", { cookie: key }), both = await call(envOn, "/all", { access: true, cookie: key });
    const retry = await call(envOn, "/all?from=admin", { access: true });
    const subAccess = await call(envOn, "/all/test/admin", { access: true }), subBoth = await call(envOn, "/all/test/admin", { access: true, cookie: key });
    const staffKey = "S".repeat(32);
    await store.put("adm:" + (await idOf(staffKey)), JSON.stringify({ u: STAFF, tier: 2, at: new Date().toISOString() }));   /* in its day */
    await store.put("admk:" + (await idOf(staffKey)), "1");   /* alive, so only the tier refuses it */
    const staffDoor = await call(envOn, "/all", { access: true, cookie: staffKey });
    ok(accessOnly.status === 302 && accessOnly.headers.get("location") === "/admin" && keyOnly.status === 401 && both.status === 200
      && subAccess.status === 401 && subBoth.status === 200 && staffDoor.status === 302,
      "with ADMIN_DOOR on, Access alone goes to the Counter's door or is refused under /all, the key alone is refused, both open, and staff's key opens nothing: "
      + JSON.stringify([accessOnly.status, accessOnly.headers.get("location"), keyOnly.status, both.status, subAccess.status, subBoth.status, staffDoor.status]));
    ok(retry.status === 302 && retry.headers.get("location") === "/admin?retry=1",
      "a return from a failed admin entry reaches a retry page instead of looping");
    await store.put("u:" + OWNER, JSON.stringify({ u: OWNER }));
    const demoted = await call(envOn, "/all", { access: true, cookie: key });
    await store.put("u:" + OWNER, JSON.stringify(ownerRecord));
    ok(demoted.status === 302, "an account taken off the owner's tier loses the door at once, its key still filed: " + demoted.status);
    const everywhere = await call(envOn, "/all/signout", { method: "POST", access: true, cookie: key, body: { u: OWNER } });
    const afterEverywhere = await call(envOn, "/all", { access: true, cookie: key });
    ok(everywhere.status === 200 && afterEverywhere.status === 302 && !(await store.get("adm:" + (await idOf(key)))),
      "Sign out everywhere removes the admin grant as well as the password session");
    const reopen = await call(envOff, "/open", { method: "POST", body: { u: OWNER, password } });
    sOwner = (await reopen.json()).session;
    const fresh = await enter(sOwner);
    const freshKey = (/^salt_adm=([A-Za-z0-9_-]{32});/.exec(fresh.headers.get("set-cookie") || "") || [])[1];

    /* ---- 6 ---- */
    const trade = async (s) => Promise.all(["/orders", "/account/claim", "/quote"].map(async (p) => {
      const r = await call(envOff, p, { method: "POST", session: s, body: {} }); return [r.status, (await r.json()).code];
    }));
    const tOwn = await trade(sOwner), tCust = await trade(sCust);
    ok(tOwn.every(([st, c]) => st === 403 && c === "adminTrade") && tCust.every(([, c]) => c !== "adminTrade"),
      "an admin account places, claims and quotes nothing, and a customer's same requests are not refused for it: " + JSON.stringify([tOwn, tCust]));

    /* ---- 7 ---- */
    const left = await call(envOn, "/all/leave", { method: "POST", cookie: freshKey });
    const after = await call(envOn, "/all", { access: true, cookie: freshKey });
    ok(left.status === 200 && /Max-Age=0/.test(left.headers.get("set-cookie") || "") && !(await store.get("adm:" + (await idOf(freshKey)))) && after.status === 302
      && ![...store.values.keys()].some((k) => k.startsWith(devPrefix(OWNER)) && /^adm:/.test(JSON.parse(store.values.get(k)).key)),
      "Leave ends the key, its pointer and the cookie, and /all sends him back to the door: " + JSON.stringify([left.status, after.status]));
    /* ---- 9: twelve hours on one sign-in ---- */
    const mint = async () => {
      const o = await call(envOff, "/open", { method: "POST", body: { u: OWNER, password } });
      const s = (await o.json()).session, e = await enter(s);
      return { s, key: (/^salt_adm=([A-Za-z0-9_-]{32});/.exec(e.headers.get("set-cookie") || "") || [])[1] };
    };
    const A1 = await mint();
    const before = await call(envOn, "/all", { access: true, cookie: A1.key });
    await store.delete("sess:" + (await idOf(A1.s)));
    const noSession = await call(envOn, "/all", { access: true, cookie: A1.key });
    ok(before.status === 200 && noSession.status === 200,
      "the door stays open after the fifteen-minute password session has gone: " + JSON.stringify([before.status, noSession.status]));
    const A2 = await mint();
    const logout = await call(envOn, "/logout", { method: "POST", session: A2.s, body: {} });
    const afterLogout = await call(envOn, "/all", { access: true, cookie: A2.key });
    const afterLogoutOther = await call(envOn, "/all", { access: true, cookie: A1.key });
    ok(logout.status === 200 && afterLogout.status === 302 && afterLogoutOther.status === 302 && !(await store.get("adm:" + (await idOf(A2.key))))
      && !(await store.get("admk:" + (await idOf(A2.key)))) && !(await store.get("admk:" + (await idOf(A1.key)))),
      "the Counter's Log out closes Salt Admin at once, on every browser of the account: " + JSON.stringify([logout.status, afterLogout.status, afterLogoutOther.status]));
    const A3 = await mint(), A3b = await mint();
    const left3 = await call(envOn, "/all/leave", { method: "POST", cookie: A3.key });
    const afterLeave = await call(envOn, "/all", { access: true, cookie: A3.key }), otherLeave = await call(envOn, "/all", { access: true, cookie: A3b.key });
    ok(left3.status === 200 && afterLeave.status === 302 && otherLeave.status === 200, "Leave shuts this browser's door and leaves another's: " + JSON.stringify([afterLeave.status, otherLeave.status]));
    const so = await call(envOn, "/all/signout", { method: "POST", access: true, cookie: A3b.key, body: { u: OWNER } });
    const afterSo = await call(envOn, "/all", { access: true, cookie: A3b.key });
    const soLeft = [await store.get("adm:" + (await idOf(A3b.key))), await store.get("admk:" + (await idOf(A3b.key)))];
    ok(so.status === 200 && afterSo.status === 302 && soLeft.every((x) => !x), "Sign out everywhere shuts the door and takes the key and its liveness: " + JSON.stringify([so.status, afterSo.status, soLeft]));
    const A4 = await mint();
    await store.delete("adm:" + (await idOf(A4.key)));
    const expired = await call(envOn, "/all", { access: true, cookie: A4.key });
    ok(expired.status === 302, "with the admin record gone (its twelve hours up) the door is shut: " + expired.status);
    const nonOwner = {};
    for (const [name, rec] of [["staff", { u: STAFF, tier: 2 }], ["customer", { u: CUST, tier: 0 }], ["no tier", { u: CUST }]]) {
      const k = (name[0] + "Z").repeat(16);
      await store.put("adm:" + (await idOf(k)), JSON.stringify(Object.assign({ at: new Date().toISOString() }, rec)));
      await store.put("admk:" + (await idOf(k)), "1");   /* in its day and alive, so only the tier refuses it */
      nonOwner[name] = (await call(envOn, "/all", { access: true, cookie: k })).status;
    }
    ok(Object.values(nonOwner).every((st) => st === 302), "a key of a tier 2 or non-admin account opens nothing: " + JSON.stringify(nonOwner));
    const A5 = await mint();
    await store.put("u:" + OWNER, JSON.stringify({ u: OWNER }));
    const untiered = await call(envOn, "/all", { access: true, cookie: A5.key });
    await store.put("u:" + OWNER, JSON.stringify(ownerRecord));
    ok(untiered.status === 302, "with the account's tier taken off its record the door shuts: " + untiered.status);

    /* ---- 10: face or finger on each open ---- */
    const ttls = [], plainPut = store.put.bind(store), plainGet = store.get.bind(store);
    store.put = async (k, v, o) => { if (/^admk?:/.test(k)) ttls.push([k, o && o.expirationTtl]); return plainPut(k, v, o); };
    try {
      const B1 = await mint(), k1 = "adm:" + (await idOf(B1.key)), l1 = "admk:" + (await idOf(B1.key));
      const minted = ttls.map(([k, t]) => [k === k1 ? "adm" : k === l1 ? "admk" : k, t]);
      ttls.length = 0;
      const kept = await call(envOn, "/all/keep", { method: "POST", access: true, cookie: B1.key });
      const renewed = ttls.map(([k, t]) => [k === k1 ? "adm" : k === l1 ? "admk" : k, t]);
      ttls.length = 0;
      const keptOff = await call(envOff, "/all/keep", { method: "POST", access: true, cookie: B1.key });
      const keptNoAccess = await call(envOn, "/all/keep", { method: "POST", cookie: B1.key });
      const keptGet = await call(envOn, "/all/keep", { access: true, cookie: B1.key });
      ok(JSON.stringify(minted) === JSON.stringify([["adm", 43200], ["admk", 300]]) && kept.status === 200
        && JSON.stringify(renewed) === JSON.stringify([["admk", 300]])
        && keptOff.status === 200 && keptNoAccess.status === 401 && keptGet.status === 405 && ttls.length === 0,
        "the key's record is filed once for twelve hours and its liveness for five minutes; /all/keep renews the liveness alone; with the door off or no Access nothing is renewed: "
        + JSON.stringify([minted, kept.status, renewed, keptOff.status, keptNoAccess.status, keptGet.status, ttls]));
      /* the theme chosen for Salt Admin (his word of 27 Dec 2026, test/theme.mjs) stands behind the same two locks and is kept for the account the door let in */
      const theme = { mood: "dusk", mode: "dark" }, road = async (env, o) => { const r = await call(env, "/all/look", o); return [r.status, r.status === 200 ? await r.json() : null]; };
      const [noKey, noAccess] = [await road(envOn, { method: "POST", access: true, body: theme }), await road(envOn, { method: "POST", cookie: B1.key, body: theme })], shutOut = [...store.values.keys()].some((k) => /^look-admin:/.test(k));
      const chose = await road(envOn, { method: "POST", access: true, cookie: B1.key, body: theme }), reads = await road(envOn, { access: true, cookie: B1.key }), doorOff = await road(envOff, { access: true });
      ok(noKey[0] === 401 && noAccess[0] === 401 && !shutOut && chose[0] === 200 && reads[1].look.mood === "dusk" && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(reads[1].look.at) && reads[1].who === OWNER && store.values.has("look-admin:" + OWNER) && !store.values.has("look:" + OWNER)
        && doorOff[0] === 200 && doorOff[1].look === null && doorOff[1].who === "",
        "Salt Admin's theme is read and written behind both locks alone, kept for the account the door let in and apart from its Counter theme: " + JSON.stringify([noKey, noAccess, shutOut, chose, reads, doorOff]));
      /* five minutes with no keep: the liveness is gone and the door is shut, though the twelve-hour record stands */
      const liveWas = await plainGet(l1);
      await store.delete(l1);
      const idle = await call(envOn, "/all", { access: true, cookie: B1.key }), idleKeep = await call(envOn, "/all/keep", { method: "POST", access: true, cookie: B1.key });
      const idleRec = !!(await plainGet(k1));
      await plainPut(l1, liveWas || "1");
      ok(idle.status === 302 && idleKeep.status === 401 && idleRec,
        "with its liveness run out the key opens nothing and a keep cannot bring it back, though its record stands: " + JSON.stringify([idle.status, idleKeep.status, idleRec]));
      /* near the end of twelve hours from the sign-in a renewal files only what is left, under a minute nothing, and past it the door is shut */
      const rec1 = await store.get(k1, "json"), hours = (h) => new Date(Date.now() - h * 3600000).toISOString();
      await plainPut(k1, JSON.stringify(Object.assign({}, rec1, { at: new Date(Date.now() - 12 * 3600000 + 200000).toISOString() })));
      ttls.length = 0;
      await call(envOn, "/all/keep", { method: "POST", access: true, cookie: B1.key });
      const late = ttls.map(([, t]) => t);
      await plainPut(k1, JSON.stringify(Object.assign({}, rec1, { at: new Date(Date.now() - 12 * 3600000 + 30000).toISOString() })));
      ttls.length = 0;
      await call(envOn, "/all/keep", { method: "POST", access: true, cookie: B1.key });
      const last = ttls.length;
      const inLastMinute = await call(envOn, "/all", { access: true, cookie: B1.key });
      await plainPut(k1, JSON.stringify(Object.assign({}, rec1, { at: hours(12.01) })));
      const pastDay = await call(envOn, "/all", { access: true, cookie: B1.key }), pastDayKeep = await call(envOn, "/all/keep", { method: "POST", access: true, cookie: B1.key });
      ok(late.length === 1 && late[0] > 150 && late[0] <= 200 && last === 0 && inLastMinute.status === 200 && pastDay.status === 302 && pastDayKeep.status === 401,
        "a renewal never runs past twelve hours from the sign-in: what is left near the end, nothing in its last minute, and the door shut past it though its record stands: "
        + JSON.stringify([late, last, inLastMinute.status, pastDay.status, pastDayKeep.status]));
      /* the review's H1: a keep that read the key a moment before Leave (the store's reads may lag) writes back nothing that opens */
      const B3 = await mint(), k3 = "adm:" + (await idOf(B3.key)), l3 = "admk:" + (await idOf(B3.key));
      const snapRec = await plainGet(k3), snapLive = await plainGet(l3);
      const left = await call(envOn, "/all/leave", { method: "POST", access: true, cookie: B3.key });
      const goneAtLeave = !(await plainGet(k3)) && !(await plainGet(l3));
      store.get = async (k, type) => (k === k3 ? (type === "json" ? JSON.parse(snapRec) : snapRec) : k === l3 ? snapLive : plainGet(k, type));
      let staleKeep;
      try { staleKeep = await call(envOn, "/all/keep", { method: "POST", access: true, cookie: B3.key }); } finally { store.get = plainGet; }
      const afterStale = await call(envOn, "/all", { access: true, cookie: B3.key });
      ok(left.status === 200 && goneAtLeave && staleKeep.status === 200 && !(await plainGet(k3)) && afterStale.status === 302,
        "a keep that read the key just before Leave renews only its liveness: the record stays deleted and the door stays shut: "
        + JSON.stringify([left.status, goneAtLeave, staleKeep.status, !!(await plainGet(k3)), afterStale.status]));
    } finally { store.put = plainPut; store.get = plainGet; }
    /* his page is told whether the second key is on, so it can send him back to the door on each open */
    const ownerOf = async (r) => { const h = await r.text(), m = /var OWNER=(\{.*?\});/.exec(h); return m ? JSON.parse(m[1]) : null; };
    const B2 = await mint();
    const pageOn = await ownerOf(await call(envOn, "/all", { access: true, cookie: B2.key })), pageOff = await ownerOf(await call(envOff, "/all", { access: true }));
    ok(!!pageOn && pageOn.door === true && !!pageOff && pageOff.door === false,
      "his page carries door true with ADMIN_DOOR on and false with it off: " + JSON.stringify([pageOn && pageOn.door, pageOff && pageOff.door]));
  } finally { globalThis.fetch = originalFetch; }

  /* ---- 8: the page ---- */
  const P = await import("../stmt/page.js");
  const C = await import("../tools/stmt-crypto.mjs");
  const { JSDOM, VirtualConsole } = await import("jsdom");
  const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
  const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return f(); };
  const wins = [];
  const open = async ({ admin, at = "/", remembered = false, enter = { ok: true, go: "/all" } }) => {
    const u = "abcd-efgh", pass = "fixture-pass-door", ck = await C.contentKey("test-secret", u), asked = [], rememberAsked = [];
    const stamped = { at: new Date().toISOString(), body: "<p>Live</p>", owed: 0, pay: null, buildId: BUILD };
    const body = Object.assign({ ok: true, wrap: await C.wrapKey(pass, ck), session: "sess-door", liveStatus: "current",
      live: Object.assign({ at: stamped.at, buildId: BUILD }, await C.encryptWith(ck, JSON.stringify(stamped))),
      env: await C.encryptWith(ck, JSON.stringify({ statements: [] })), prices: null }, admin === undefined ? {} : { admin, adminLabel: admin === 2 ? "Staff" : "Salt Admin" });
    /* jsdom follows no navigation and says so on its console, which is how a page that went on is told from one that stayed */
    let work, went = 0;
    const vc = new VirtualConsole(); vc.on("jsdomError", (e) => { if (/navigation/i.test(e.message)) went++; });
    const dom = new JSDOM(P.landingPage(u, "ndr", null), { url: "https://site.test" + at, virtualConsole: vc, runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
      try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
      if (remembered) win.localStorage.setItem("salt-stmt-remember", JSON.stringify({ u, t: "a".repeat(32), k: "a".repeat(32) }));
      win.scrollTo = () => {}; win.open = () => null; win.HTMLElement.prototype.scrollIntoView = function () {};
      win.fetch = async (path, init) => {
        const p = String(path), m = (init && init.method) || "GET";
        if (p === "/remember/open") rememberAsked.push(p);
        if (p === "/admin/enter") asked.push((init.headers || {})["X-Stmt-Session-Token"] || "");
        const j = (p === "/open" || p === "/account") ? body : (p === "/orders" && m === "GET") ? { ok: true, orders: [], claims: [] } : p === "/admin/enter" ? enter : null;
        return { ok: !!(j && j.ok), status: j ? (j.ok ? 200 : 403) : 404, json: async () => j || { ok: false } };
      };
      work = pageWork(win);
    } });
    wins.push(dom.window);
    const d = dom.window.document;
    await work.quiet();
    d.getElementById("un").value = u; d.getElementById("pw").value = pass;
    d.getElementById("f").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
    await until(() => !d.getElementById("tabs").hidden);
    await work.quiet();
    const rowNow = () => [...d.querySelectorAll("#devRows > li")].find((li) => t(li.querySelector(".amb-setting__name")) === (admin === 2 ? "Staff" : "Salt Admin")), row = rowNow();
    return { d, row, asked, went: () => went, rememberAsked, note: () => t(rowNow() && rowNow().querySelector(".amb-setting__value")), place: () => d.getElementById("tabs").getAttribute("data-place") };
  };
  try {
    const A = await open({ admin: 1 }), Cu = await open({});
    ok(!!A.row && t(A.row.querySelector("button")) === "Open" && !Cu.row && A.asked.length === 0,
      "This device carries Salt Admin and its Open for an admin account, none for a customer, and away from /admin nothing is asked by itself");
    const G = await open({ admin: 1, at: "/admin" });
    const S = await open({ admin: 2, at: "/admin", enter: { ok: false, error: "This account cannot open that page.", code: "adminNot" } });
    ok(G.asked.length === 1 && G.asked[0] === "sess-door" && S.asked.length === 1 && S.note() === "This account cannot open that page." && S.place() === "stmt" && G.went() === 1 && S.went() === 0,
      "at /admin an admin account asks for its key once on its own session and goes on, and one refused stays and is told why on This device: " + JSON.stringify([G.asked, S.note(), S.place(), G.went(), S.went()]));
    /* staff go on to /staff by the same road, and to no address the page does not know */
    const T = await open({ admin: 2, at: "/admin", enter: { ok: true, go: "/staff" } }), X = await open({ admin: 2, at: "/admin", enter: { ok: true, go: "/elsewhere" } });
    ok(T.asked.length === 1 && T.went() === 1 && !!T.row && X.asked.length === 1 && X.went() === 0 && !!X.note(),
      "a staff account at /admin goes on to its own page, its row on This device named Staff, and an answer naming any other address is not followed: " + JSON.stringify([T.went(), X.went(), X.note()]));
    const R = await open({ admin: 1, at: "/admin", remembered: true });
    ok(R.rememberAsked.length === 0 && R.asked.length === 1,
      "the admin door asks for a password instead of opening the remembered account");
    const retryPage = await open({ admin: 1, at: "/admin?retry=1" });
    ok(retryPage.asked.length === 0 && retryPage.note() === "Could not open. Try again."
      && !!retryPage.row.querySelector("button"), "a failed return shows the reason and a retry without opening again");
  } finally { for (const w of wins) w.close(); }
}
