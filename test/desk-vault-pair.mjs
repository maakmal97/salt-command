import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import worker from "../src/worker.js";
import { openMaster } from "../tools/payload.mjs";
import { sqliteAdapter } from "../tools/vault-maintenance.mjs";
import { pairClient } from "../tools/vault-pair-client.mjs";
import { vaultEncrypt } from "../tools/seed-vault.mjs";

/* the Desk reads the name vault and writes none of it. A name is filed on Salt Admin; the laptop's
   seed and pair tools still write the pair through the Worker. What the Desk keeps: unlock reads one pair revision for names and
   places together, and a record a device still holds from before (saltVaultPending, sealed and never confirmed) is shown with a
   link to Salt Admin and a Discard that asks first, drops only this device's copy and sends nothing. */
export async function run({ ok }) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("../migrations/0015_vault_pair.sql", import.meta.url), "utf8"));
  sqlite.exec(readFileSync(new URL("../migrations/0016_vault_write_gate.sql", import.meta.url), "utf8"));
  const pass = "invented-desk-vault-pass", key = "invented-desk-vault-key-32-characters";
  const originalNames = { "CX1-ZED": "Invented original" }, originalPlaces = { _base: { lat: 3.1, lng: 101.7 } };
  const seal = async (value) => vaultEncrypt(pass, value);
  sqlite.prepare("INSERT INTO vault_pair(one,revision,names,places,updated) VALUES (1,1,?,?,?)")
    .run(JSON.stringify(await seal(originalNames)), JSON.stringify(await seal(originalPlaces)), "2026-10-01T00:00:00.000Z");
  const env = { SALT_LEDGER: sqliteAdapter(sqlite), SALT_WRITE_KEY: key, VAULT_STORE: "pair", REQUIRE_ACCESS: "0" };
  const transport = (req) => worker.fetch(req, env, { waitUntil() {} });
  const client = pairClient({ base: "https://desk.test", writeKey: key, fetch: transport });
  /* the laptop's pair tool moves the pair on: a name and a place written together, as revision 2 */
  const before = await client.read();
  await client.write({ at: "2026-10-01T00:01:00.000Z", expectedRevision: before.revision,
    names: await seal({ "CX1-ZED": "Invented local", "CX2-ZED": "Invented unrelated" }),
    places: await seal({ ...originalPlaces, "CX1-ZED": { lat: 3.2, lng: 101.8 } }) });
  const { w } = await openMaster();
  const sent = [];
  try {
    Object.defineProperty(w, "crypto", { value: webcrypto, configurable: true });
    w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
    w.localStorage.setItem("saltWriteKey", key);
    w.fetch = async (path, options = {}) => {
      const method = (options.method || "GET").toUpperCase();
      if (method !== "GET") sent.push([String(path), method]);
      return transport(new Request("https://desk.test/" + path, { ...options, headers: options.headers || {}, cache: "no-store" }));
    };
    w.eval("qSyncState='server';render=function(){};renderReveal=function(){};window.__asked=[];window.__answer=false;"
      + "deskAsk=function(q){__asked.push(String(q));return Promise.resolve(__answer);};");

    ok(["wbVaultFile", "wbVaultRecover", "wbVaultCancel", "vaultSave", "vaultPlacesSave"].every((n) => w.eval("typeof " + n) === "undefined"),
      "the Desk carries no vault writer, no Retry and no Cancel: a name is filed on Salt Admin");

    /* unlock: an older names envelope in hand, the pair moved on; both maps come from the one revision read now */
    w.eval("vaultPairVersion=1;NAME_VAULT=" + JSON.stringify(await seal(originalNames)) + ";");
    const revealed = await w.vaultReveal(pass);
    const opened = JSON.parse(w.eval("JSON.stringify({names:vaultNames,places:vaultPlaces})"));
    ok(revealed && opened.names["CX1-ZED"] === "Invented local" && opened.places["CX1-ZED"]?.lat === 3.2 && opened.places._base?.lat === 3.1,
      "Desk unlock rereads one pair revision before opening names and places instead of mixing old names with new places");

    /* a record held from before: sealed, never confirmed */
    const held = JSON.stringify({ v: 1, body: { operation: "names", expectedRevision: 1, names: await seal({ "CX3-ZED": "Invented held" }) } });
    ok(w.eval("wbVaultRetryMarkup()") === "", "with nothing held the Desk shows no held-name notice");
    w.localStorage.setItem("saltVaultPending", held);
    const notice = w.eval("wbVaultRetryMarkup()");
    ok(/A name change held on this device/.test(notice) && /Look on Salt Admin first: if the name is not there, file it again there, then discard it/.test(notice)
      && /href="admin\?to=needs"/.test(notice) && /onclick="wbVaultDiscard\(\)"/.test(notice)
      && !/Retry|Send again|wbVaultRecover/.test(notice) && !notice.includes("Invented held"),
      "a held record is shown with Salt Admin's link and a Discard, no Retry, and never its sealed contents");

    w.eval("__answer=false;");
    const kept = await w.eval("wbVaultDiscard()");
    ok(kept === false && w.localStorage.getItem("saltVaultPending") === held && w.__asked.length === 1
      && /never confirmed/.test(w.__asked[0]),
      "Discard asks first, and a no keeps the held record exactly as it was");
    w.eval("__answer=true;");
    const dropped = await w.eval("wbVaultDiscard()");
    ok(dropped === true && w.localStorage.getItem("saltVaultPending") === null && w.eval("wbVaultRetryMarkup()") === "",
      "a yes drops this device's copy and the notice with it");
    const pair = await client.read();
    ok(sent.length === 0 && pair.revision === 2,
      `nothing the Desk did here sent a write: the pair stands at the revision the laptop wrote (${JSON.stringify(sent)}, revision ${pair.revision})`);
  } finally { w.close(); sqlite.close(); }
}
