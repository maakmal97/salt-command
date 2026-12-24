/* test/desk-name-check.mjs: THE LIVE DESK LOOKED THROUGH FOR NAMES ON HIS PHONE.
 * The suite's own scan needs the plaintext directory, which only the laptop held. Once Show names opens the vault, the Desk reads its own
 * served file and looks in it for every name and place the vault holds, by the suite's rules, and draws what it found in the Names panel.
 *   N1  the scan: a name or place bounded by non-letters is found, with or without a place after it, each part of an address too; every
 *       party code (the vault's and the roster's) is taken out first; a filed locality, a place on the public list, a state, the country,
 *       an area name, a house number, a stopword, a desk word and a word under three letters are not looked for, a desk word said; a
 *       directory longer than one batch is looked through to its end
 *   N2  Show names reads /desk once, a GET that sends nothing, and the panel names what it found; no name leaves the window or is kept
 *   N3  a desk that will not read, a sign-in page in its place, a refusing status or a look that fails says it was not looked through;
 *       places that did not open are said
 *   N4  the panel says it is looking; the lock drops what it found, and a look from before a lock never draws
 *   N5  the skip lists are tools/book.mjs's own
 *   N6  his service worker passes a read of /desk to the network and never keeps it; opening /desk still has its offline shell
 * Every code, name and place is invented. Every assertion was proved red by its own mutation (./desk-name-check.mutations.json). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { webcrypto } from "node:crypto";

const REPO = join(import.meta.dirname, "..");

export async function run({ ok }) {
  const { openMaster } = await import("../tools/payload.mjs");
  const V = await import("../tools/seed-vault.mjs");
  const B = await import("../tools/book.mjs");
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  try {
    if (!w.crypto || !w.crypto.subtle) { try { Object.defineProperty(w, "crypto", { value: webcrypto, configurable: true }); } catch (e) { w.crypto = webcrypto; } }
    const J = JSON.stringify, rd = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
    /* public geography from the desk's own data: a locality filed for a party and an area's short name */
    const local = rd("(function(){var a=new Set();DISTRICTS.forEach(function(d){a.add(d.name.toLowerCase());});AREAS.forEach(function(x){a.add(x.short.toLowerCase());});"
      + "PLACE_LIST.forEach(function(x){a.add(x.n.toLowerCase());});var v=Object.values(PLACED).find(function(g){return Array.isArray(g)&&typeof g[2]==='string'&&g[2].trim().length>=3&&!a.has(g[2].trim().toLowerCase());});return v[2].trim();})()");   /* a locality that is no area name and not on the place list */
    const area = rd("(function(){var l=new Set(Object.values(PLACED).filter(function(g){return Array.isArray(g)&&typeof g[2]==='string';}).map(function(g){return g[2].trim().toLowerCase();}));"
      + "PLACE_LIST.forEach(function(x){l.add(x.n.toLowerCase());});"
      + "return AREAS.find(function(a){return a.short.length>=4&&!l.has(a.short.toLowerCase());}).short;})()");   /* an area that is no filed locality and not on the place list */
    /* a name on the public place list that is no area and no filed locality, a state, and a roster code that is no vault key with
       letters at its end that are no public place */
    const listed = rd("(function(){var a=new Set();DISTRICTS.forEach(function(d){a.add(d.name.toLowerCase());});AREAS.forEach(function(x){a.add(x.short.toLowerCase());});"
      + "Object.values(PLACED).forEach(function(g){if(Array.isArray(g)&&typeof g[2]==='string')a.add(g[2].trim().toLowerCase());});"
      + "return PLACE_LIST.find(function(x){return x.n.length>=4&&!a.has(x.n.toLowerCase());}).n;})()");
    const state = rd("DISTRICTS.find(function(d){return d.state&&d.state.length>=5;}).state");
    const rcode = rd("(function(){var p=new Set(['malaysia']);PLACE_LIST.forEach(function(x){p.add(x.n.toLowerCase());});DISTRICTS.forEach(function(d){p.add(d.name.toLowerCase());p.add(String(d.state).toLowerCase());});"
      + "AREAS.forEach(function(x){p.add(x.short.toLowerCase());});Object.values(PLACED).forEach(function(g){if(Array.isArray(g)&&typeof g[2]==='string')p.add(g[2].trim().toLowerCase());});"
      + "return roster.find(function(c){var t=c.split('-').pop();return /^[A-Z]{3,}$/.test(t)&&!p.has(t.toLowerCase());});})()");
    const rtail = rcode.split("-").pop();

    /* ---- N1 the scan itself ---- */
    const names = { "CQ9-ZQL": "Zorvana Quill (Brindlemoor)", "CQ9-PAK": "Pemberly Askett", "CQ9-BRV": "Wendle Fosk (BRV)",
      "CQ9-TVT": "Thessaly Vant (" + local + ")", "CQ9-ORL": "Orlena Cobb (" + area + ")", "CQ9-MAX": "Max (Quorrin Dale)", "CQ9-TBC": "tbc", "CQ9-ED": "Ed",
      "CQ9-RST": "Brix Tollan (" + rtail + ")" };
    const places = { "CQ9-ZQL": { addr: "No. 12, Lorong Vessimer 9, Kampung Hiltrow, 47500 " + listed + ", " + state + ", Malaysia", lat: 3.1, lng: 101.6 },
      "CQ9-ORL": { addr: "Jalan Tessop 4;Bukit Arnwell 68100\nTaman Quiller" },
      "CQ9-PAK": { addr: null }, _base: { addr: null, lat: 3, lng: 101.4 } };
    const scan = async (desk) => JSON.parse(await w.eval("deskNameHits(" + J(desk) + "," + J(names) + "," + J(places) + ").then(function(r){return JSON.stringify(r);})"));
    const all = await scan("<p>Zorvana Quill</p> at Brindlemoor; Pemberly Askett, Wendle Fosk. " + local + " " + area + " Thessaly Vant Orlena Cobb"
      + " Max revenue, Quorrin Dale, tbc, Ed. No. 12, Lorong Vessimer 9, Kampung Hiltrow, 47500 " + listed + ", " + state + ", Malaysia. " + rcode
      + " Jalan Tessop 4, Bukit Arnwell 68100, Taman Quiller.");
    const want = ["Zorvana Quill", "Brindlemoor", "Pemberly Askett", "Wendle Fosk", "Thessaly Vant", "Orlena Cobb", "Quorrin Dale", "Lorong Vessimer 9", "Kampung Hiltrow",
      "Jalan Tessop 4", "Bukit Arnwell", "Taman Quiller"];
    ok(J([...all.hits].sort()) === J([...want].sort()) && J(all.skipped) === J(["Max"]) && all.checked === 15,
      "N1 every name and place is found where it stands as a word, a name with no place and each part of an address too, split at a comma, a semicolon or a line, a postcode off either end; a filed locality, a place on the public list, a state, the country, a house number, an area name, a stopword, a desk word and a short word are not looked for or counted, the desk word said: " + J(all));
    const inner = await scan("Zorvana Quillson, xPemberly Askett, CQ9-BRV, Brindlemoors");
    const bare = await scan("route BRV north");
    ok(inner.hits.length === 0 && J(bare.hits) === J(["BRV"]),
      "N1 a name inside a longer word is no hit, and a party code is taken out before the look, so its place letters are found only standing alone: " + J({ inner, bare }));
    const many = {};
    for (let i = 0; i < 60; i++) many["CQ9-M" + i] = "Quell Marrow" + String.fromCharCode(97 + (i % 26)) + String.fromCharCode(97 + Math.floor(i / 26));
    many["CQ9-ZZ"] = "Zuvane Orrick";
    const long = JSON.parse(await w.eval("deskNameHits('the end: Zuvane Orrick'," + J(many) + ",{}).then(function(r){return JSON.stringify(r);})"));
    ok(J(long.hits) === J(["Zuvane Orrick"]) && long.checked === 61,
      "N1 a directory longer than one batch is looked through to its last name: " + J({ hits: long.hits, checked: long.checked }));

    /* ---- N2 Show names reads the live desk and names what it found ---- */
    const sealed = J(await V.vaultEncrypt("pw", names));
    const pl = J(await V.vaultEncrypt("pw", places));
    const desk = (body) => "<script>function deskNameHits(){}</script>" + body;
    const stub = (deskAnswer) => w.eval("(function(){NAME_VAULT=" + sealed + ";vaultPairVersion=0;window.__calls=[];window.__hold=null;"
      + "var A=function(st,j,t){return Promise.resolve({ok:st===200,status:st,json:function(){return Promise.resolve(j);},text:function(){return Promise.resolve(t);}});};"
      + "window.fetch=function(u,o){window.__calls.push({u:String(u),o:o||null});var s=String(u);"
      + "if(s==='vault/addr')return A(200,{ok:true,vault:" + pl + "});if(s==='vault/key')return A(200,{ok:true,vault:null});"
      + "if(s==='/desk'){" + deskAnswer + "}return A(200,{ok:true});};})();");
    const settle = async () => { for (let i = 0; i < 50 && rd("deskNameCheck&&deskNameCheck.state") === "reading"; i++) await new Promise((r) => setTimeout(r, 5)); };
    const panel = () => rd("(function(){var e=document.querySelector('#revealCtrl .deskname');return e?e.textContent:null;})()");
    stub("return A(200,null," + J(desk("<p>Pemberly Askett</p><p>Brindlemoor</p>")) + ");");
    w.eval("idOpen=true;");
    await w.eval("vaultReveal('pw')");
    await settle();
    const calls = rd("window.__calls"), deskCalls = calls.filter((c) => c.u === "/desk");
    const named = Object.values(names).flatMap((v) => [v, ...String(v).split(/[()]/)]).map((s) => s.trim()).filter((s) => s.length >= 4);
    const sent = J(calls.map((c) => [c.u, c.o && c.o.body, c.o && c.o.headers]));
    const kept = String(w.eval("JSON.stringify([Object.assign({},localStorage),Object.assign({},sessionStorage)])"));
    ok(deskCalls.length === 1 && !(deskCalls[0].o && (deskCalls[0].o.method || deskCalls[0].o.body)) && deskCalls[0].o && deskCalls[0].o.redirect === "manual"
      && deskCalls[0].o.cache === "no-store" && deskCalls[0].o.credentials === "same-origin" && !named.some((n) => sent.includes(n) || kept.includes(n)),
      "N2 Show names reads the live desk once, a plain GET that follows no sign-in and sends nothing, and no name leaves the window: " + J(calls.map((c) => c.u)));
    const line = panel();
    ok(!!line && /shows 2 of the 15 names and places: (Pemberly Askett, Brindlemoor|Brindlemoor, Pemberly Askett)\. Each comes out in the next version\./.test(line) && /desk uses them as words: Max/.test(line)
      && rd("document.querySelector('#revealCtrl .deskname').className").includes("amb-field__error"),
      "N2 the Names panel names each name and place the live desk shows, as an error, and the desk words it did not look for: " + J(line));
    w.eval("lockVault();");
    stub("return A(200,null," + J(desk("<p>nothing here</p>")) + ");");
    await w.eval("vaultReveal('pw')");
    await settle();
    const cleanLine = panel();
    ok(/shows none of the 15 names and places\./.test(cleanLine || "") && rd("document.querySelector('#revealCtrl .deskname').className").includes("amb-field__hint"),
      "N2 a clean desk says none of them shows: " + J(cleanLine));

    /* ---- N3 a desk that will not read ---- */
    w.eval("lockVault();");
    stub("return Promise.reject(new Error('offline'));");
    await w.eval("vaultReveal('pw')");
    await settle();
    const off = panel();
    w.eval("lockVault();");
    stub("return A(200,null,'<html><body>Sign in with Cloudflare Access</body></html>');");
    await w.eval("vaultReveal('pw')");
    await settle();
    const signin = panel();
    w.eval("lockVault();");
    stub("return A(500,null," + J(desk("<p>Pemberly Askett</p>")) + ");");
    await w.eval("vaultReveal('pw')");
    await settle();
    const refused = panel();
    ok(/could not be read here/.test(off || "") && /could not be read here/.test(signin || "") && /could not be read here/.test(refused || ""),
      "N3 an unreadable desk, a sign-in page in its place, or a desk under a refusing status, says it was not looked through: " + J({ off, signin, refused }));
    /* the look itself fails: the line says the desk was not looked through, never "Looking" for ever */
    const loose = [], onLoose = (e) => loose.push(String(e && e.message || e));
    process.on("unhandledRejection", onLoose);   /* a look left uncaught would otherwise end this run before its check could say so */
    w.eval("lockVault();window.__look=deskNameHits;deskNameHits=function(){return Promise.reject(new Error('cut'));};");
    stub("return A(200,null," + J(desk("<p>nothing here</p>")) + ");");
    await w.eval("vaultReveal('pw')");
    await settle();
    const broke = panel();
    w.eval("deskNameHits=window.__look;");
    await new Promise((r) => setTimeout(r, 10));
    process.off("unhandledRejection", onLoose);
    ok(/could not be read here/.test(broke || "") && loose.length === 0,
      "N3 a look that fails says the desk was not looked through, and nothing is left uncaught: " + J({ broke, loose }));
    /* the places do not open: the line says the addresses were not looked for; when they do, it says nothing of them */
    w.eval("lockVault();");
    stub("return A(200,null," + J(desk("<p>nothing here</p>")) + ");");
    w.eval("(function(){var f=window.fetch;window.fetch=function(u,o){return String(u)==='vault/addr'?Promise.resolve({ok:false,status:503,json:function(){return Promise.resolve({});}}):f(u,o);};})();");
    await w.eval("vaultReveal('pw')");
    await settle();
    const shut = panel();
    ok(/The addresses did not open on this device, so they were not looked for\./.test(shut || "") && !/addresses/.test(cleanLine || ""),
      "N3 when the places do not open, the line says the addresses were not looked for, and only then: " + J({ shut, cleanLine }));

    /* ---- N4 the lock drops it ---- */
    w.eval("lockVault();renderReveal();");
    const afterLock = { check: rd("deskNameCheck"), line: panel() };
    const held = "return new Promise(function(res){window.__hold=function(){res(A(200,null," + J(desk("<p>Pemberly Askett</p>")) + "));};});";
    stub(held);
    await w.eval("vaultReveal('pw')");
    const reading = panel();
    w.eval("lockVault();renderReveal();");
    w.eval("window.__hold&&window.__hold();");
    for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 5));
    const late = { check: rd("deskNameCheck"), line: panel() };
    ok(/Looking through the live desk for these names/.test(reading || "") && afterLock.check === null && afterLock.line === null && late.check === null && late.line === null,
      "N4 the panel says it is looking while it reads; the lock drops what the look found, and a look still reading when the names lock draws nothing: " + J({ reading, afterLock, late }));
    /* the names locked while the look itself runs, after the read: the look's answer is dropped */
    w.eval("lockVault();window.__look=deskNameHits;window.__lookHold=null;deskNameHits=function(d,n,p){var real=window.__look(d,n,p);return new Promise(function(res){window.__lookHold=function(){res(real);};});};");
    stub("return A(200,null," + J(desk("<p>Pemberly Askett</p>")) + ");");
    await w.eval("vaultReveal('pw')");
    for (let i = 0; i < 50 && !rd("!!window.__lookHold"); i++) await new Promise((r) => setTimeout(r, 5));
    const looking = rd("!!window.__lookHold");
    w.eval("lockVault();renderReveal();window.__lookHold();");
    for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 5));
    const midLook = { check: rd("deskNameCheck"), line: panel() };
    w.eval("deskNameHits=window.__look;");
    ok(looking && midLook.check === null && midLook.line === null,
      "N4 a lock while the look itself runs drops its answer: " + J({ looking, midLook }));
    /* the names locked and opened again while the first look read: the second look's answer stands, the first one's never */
    w.eval("lockVault();");
    stub(held);
    await w.eval("vaultReveal('pw')");
    const firstHold = w.eval("window.__hold");
    w.eval("lockVault();");
    stub("return A(200,null," + J(desk("<p>nothing here</p>")) + ");");
    await w.eval("vaultReveal('pw')");
    await settle();
    firstHold();
    for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 5));
    const again = panel();
    ok(/shows none of the 15 names and places\./.test(again || ""),
      "N4 a look from before the names locked and opened again never draws over the newer one: " + J(again));

    /* ---- N5 one set of skip lists ---- */
    ok(J(rd("NAME_STOP").slice().sort()) === J([...B.NAME_STOPWORDS].sort()) && J(rd("NAME_CLASH").slice().sort()) === J([...B.NAME_COLLISIONS].sort()),
      "N5 the Desk skips exactly tools/book.mjs's stopwords and desk words: " + J({ stop: rd("NAME_STOP"), clash: rd("NAME_CLASH") }));
  } finally { w.close(); }

  /* ---- N6 his service worker ---- */
  const vm = await import("node:vm");
  const sw = readFileSync(join(REPO, "public", "sw.js"), "utf8");
  const answered = (path, mode) => {
    const L = {}, told = [];
    const ctx = { URL, console, caches: { match: async () => undefined, open: async () => ({ put() {} }) },
      self: { addEventListener: (t, f) => { L[t] = f; }, location: { origin: "https://salt-command.example" } },
      fetch: async () => ({ status: 200, type: "basic", redirected: false, clone() { return this; } }) };
    vm.createContext(ctx); vm.runInContext(sw, ctx);
    L.fetch({ request: { method: "GET", url: "https://salt-command.example" + path, mode }, respondWith: (p) => told.push(p), waitUntil() {} });
    return told.length;
  };
  ok(answered("/desk", "cors") === 0 && answered("/desk.html", "cors") === 0 && answered("/desk", "navigate") === 1 && answered("/icon-192.png", "cors") === 1,
    "N6 a read of /desk passes his service worker by to the network and is never kept, while opening /desk keeps its offline shell");
}
