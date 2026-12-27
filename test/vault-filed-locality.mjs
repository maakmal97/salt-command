/* test/vault-filed-locality.mjs: A LOCALITY ALREADY FILED IS PUBLIC, SO PLACE ON THE MAP MAY FILE IT AGAIN. Salt Admin's Place
 * list carries the localities filed in PLACED (Permaisuri among them), which are public, so the Desk's vault check
 * must take them as well as the official list, the areas and the gazetteer, or it refuses a place the page itself offers
 * ("A public locality must be on the official place list or gazetteer").
 *   F1  the Desk Worker files a point whose locality is already filed beside another party's point, over the real routes
 *   F2  a locality neither official nor filed is still refused, and nothing is written to the pair
 *   F3  a filed locality is matched whole, never as a part of a longer word
 *   F4  a locality written by hand is filed in the list's own format: a locality typed in another case
 *       or spacing is filed in the spelling already filed, over the real routes
 *   F5  and in the official list's spelling, else in its own words tidied, the short forms spelled out
 *   F6  Amend ID's point (the Worker's geo road) is filed in the same spelling, over the real routes
 *   F7  a place in any state of Malaysia is official
 * Each check red under its own mutation (test/vault-filed-locality.mutations.json, run with tools/section.mjs). */
import { webcrypto } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { handleMaker } from "../stmt/maker.js";
import worker from "../src/worker.js";
import { officialVaultPoint, vaultLocalityPoint } from "../src/vault-locality.js";

export async function run({ ok }) {
  const pass = "invented-vault-pass", key = "filed-locality-fixture-capability";
  const sqlite = new DatabaseSync(":memory:");
  for (const file of readdirSync(new URL("../migrations/", import.meta.url)).filter((f) => /^[0-9]+_.*[.]sql$/.test(f)).sort())
    sqlite.exec(readFileSync(new URL("../migrations/" + file, import.meta.url), "utf8"));
  const bound = (st, args) => ({
    run() { return { meta: { changes: Number(st.run(...args).changes) } }; },
    first() { return st.get(...args) || null; }, all() { return { results: st.all(...args) }; }
  });
  const d1 = {
    batch(list) {
      sqlite.exec("BEGIN IMMEDIATE");
      try { const result = list.map((s) => s.run()); sqlite.exec("COMMIT"); return result; }
      catch (error) { sqlite.exec("ROLLBACK"); throw error; }
    },
    prepare(sql) { const st = sqlite.prepare(sql); return Object.assign(bound(st, []), { bind: (...a) => bound(st, a) }); }
  };
  const state = (k, v) => sqlite.prepare("INSERT OR REPLACE INTO state(key,doc) VALUES (?,?)").run(k, JSON.stringify(v));
  state("PRODUCTS", { salt: { name: "salt" } });
  state("PRICING", { tierNames: [], byProduct: { salt: { stockCost: 40, inputs: { policy: { tierRule: { fixed: true } } } } } });
  state("roster", ["CX1-FIK", "CX2-QOR"]); state("associates", []);
  /* an invented locality word, filed for one party, that is on no official list, area or gazetteer */
  /* filed in a spelling the tidying would not give, so F4 reads the filed one */
  state("PLACED", { "CX2-QOR": [3.1, 101.71, "ZorvenHill"] });
  sqlite.exec("INSERT INTO snapshot(one,v,stamped) VALUES (1,'filed-locality-fixture',NULL)");
  const crypt = async (value) => {
    const salt = webcrypto.getRandomValues(new Uint8Array(16)), iv = webcrypto.getRandomValues(new Uint8Array(12));
    const base = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
    const aes = await webcrypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 1000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
    return { v: 1, salt: Buffer.from(salt).toString("base64"), iv: Buffer.from(iv).toString("base64"),
      ct: Buffer.from(await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(JSON.stringify(value)))).toString("base64") };
  };
  const names = await crypt({ "CX1-FIK": "Invented Person", "CX2-QOR": "Invented Other" });
  sqlite.prepare("INSERT INTO vault_pair(one,revision,names,places,updated) VALUES (1,1,?,?,?)")
    .run(JSON.stringify(names), JSON.stringify(await crypt({ _base: { addr: "Invented base", lat: 3.1, lng: 101.7 } })), "2026-11-12T01:00:00.000Z");
  const map = new Map();
  const kv = {
    get: async (k, type) => { const v = map.get(k) ?? null; return type === "json" && v ? JSON.parse(v) : v; },
    put: async (k, v) => { map.set(k, v); }, delete: async (k) => { map.delete(k); },
    list: async ({ prefix = "" } = {}) => ({ keys: [...map.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true })
  };
  const deskEnv = { SALT_LEDGER: d1, SALT_QUEUE: kv, COUNTER_MAKER_KEY: key, REQUIRE_ACCESS: "0", VAULT_STORE: "pair" };
  const counterEnv = { STMT: kv, COUNTER_MAKER_KEY: key, DESK_MAKER: { fetch: (request) => worker.fetch(request, deskEnv, { waitUntil() {} }) } };
  const route = "/all/maker/inputs/place";
  const place = async (at, locality) => {
    const revision = sqlite.prepare("SELECT revision FROM vault_pair").get().revision;
    const places = await crypt({ _base: { addr: "Invented base", lat: 3.1, lng: 101.7 }, "CX1-FIK": { addr: "Invented lane", lat: 3.0976, lng: 101.7127, src: "google" } });
    const body = { at, places: { "CX1-FIK": [3.1, 101.71, locality] }, addrVault: places, pair: { expectedRevision: revision, names, places } };
    const res = await handleMaker(new Request("https://counter.test" + route, { method: "POST", body: JSON.stringify(body) }), counterEnv, route, { email: "maakmal97@icloud.com" });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const revision = () => sqlite.prepare("SELECT revision FROM vault_pair").get().revision;
  try {
    /* F1 */
    const filed = await place("2026-11-12T02:00:00.000Z", "Zorvenhill");
    ok(filed.status === 200 && filed.body.ok === true && revision() === 2
      && sqlite.prepare("SELECT COUNT(*) n FROM draft WHERE id=?").get("2026-11-12T02:00:00.000Z").n === 1,
      "F1 a point whose locality is already filed for another party is filed, the pair moved and its draft made: " + JSON.stringify(filed));
    /* F2 */
    const before = revision(), stranger = await place("2026-11-12T02:01:00.000Z", "Quellbrook");
    ok(stranger.status === 400 && /official place list or gazetteer/.test(stranger.body.error || "") && revision() === before,
      "F2 a locality neither official nor filed is still refused, nothing written: " + JSON.stringify(stranger));
    /* F3 */
    const parts = await Promise.all([[3.1, 101.71, "Zorvenhill Utara"], [3.1, 101.71, "Zorven"], [3.1, 101.71, " zorvenhill "]]
      .map((p) => officialVaultPoint(p, { "CX2-QOR": [3.1, 101.71, "Zorvenhill"] })));
    ok(JSON.stringify(parts) === "[false,false,true]",
      "F3 a filed locality is matched whole, as the place key reads it, never inside a longer word: " + JSON.stringify(parts));
    /* F7 */
    const wide = await Promise.all([[1.55, 110.33, "Kuching"], [3.24, 114.39, "Long Lobang"], [6.12, 100.36, "Alor Setar"], [1.55, 110.33, "Quellbrook Utara"]].map((p) => officialVaultPoint(p, {})));
    ok(JSON.stringify(wide) === "[true,true,true,false]",
      "F7 a town of another state is official, whether the list or only the gazetteer has it, and an invented one there is still not: " + JSON.stringify(wide));
    /* F4 */
    const typed = await place("2026-11-12T02:02:00.000Z", "  zorvenHILL ");
    const row = sqlite.prepare("SELECT entry FROM draft WHERE id=?").get("2026-11-12T02:02:00.000Z");
    const filedPoint = row && JSON.parse(row.entry).payload.places["CX1-FIK"];
    ok(typed.status === 200 && JSON.stringify(filedPoint) === JSON.stringify([3.1, 101.71, "ZorvenHill"]),
      "F4 a locality typed in another case and spacing is filed in the spelling already filed: " + JSON.stringify({ typed, filedPoint }));
    /* F5 */
    const spelt = [[3.22, 101.72, "taman   MELATI"], [3.22, 101.72, "tmn melati"], [3.15, 101.63, "ttdi"], [3.1, 101.7, " kg. quellvale  ss2 "]]
      .map((p) => vaultLocalityPoint(p, {})[2]);
    ok(JSON.stringify(spelt) === JSON.stringify(["Taman Melati", "Taman Melati", "TTDI", "Kampung Quellvale SS2"]),
      "F5 a typed locality takes the official list's spelling, else its own words tidied with the short forms spelled out: " + JSON.stringify(spelt));
    /* F6 */
    const amendRoute = "/all/maker/inputs/amend-id", amendAt = "2026-11-12T02:03:00.000Z";
    const addrVault = await crypt({ _base: { addr: "Invented base", lat: 3.1, lng: 101.7 }, "CX1-FIK": { addr: "Invented lane", lat: 3.0976, lng: 101.7127, src: "google" } });
    const amendBody = { at: amendAt, from: "CX1-FIK", to: "CX1-FIK", geo: [3.1, 101.71, " zorvenHILL"], vault: names, addrVault,
      pair: { expectedRevision: revision(), names, places: addrVault } };
    const amendRes = await handleMaker(new Request("https://counter.test" + amendRoute, { method: "POST", body: JSON.stringify(amendBody) }), counterEnv, amendRoute, { email: "maakmal97@icloud.com" });
    const amended = { status: amendRes.status, body: await amendRes.json().catch(() => ({})) };
    const amendRow = sqlite.prepare("SELECT entry FROM draft WHERE id=?").get(amendAt);
    const amendPoint = amendRow && JSON.parse(amendRow.entry).payload.places["CX1-FIK"];
    ok(amended.status === 200 && JSON.stringify(amendPoint) === JSON.stringify([3.1, 101.71, "ZorvenHill"]),
      "F6 Amend ID's point is filed in the spelling already filed: " + JSON.stringify({ amended, amendPoint }));
  } catch (e) { ok(false, "the filed-locality section stopped on an error: " + (e && e.stack || e)); }
}
