/* book.mjs — what the book IS, and how to read it out of the desk.
 *
 * Extracted from ledger.mjs when d1.mjs needed the same answers. Two copies of "which
 * declarations are the ledger" would be two things to keep true, and the one that drifted
 * would drift silently: the extract would carry a row the store never checked, or the store
 * would be proven against a list that no longer matched the book. One definition, imported.
 */
import { readFileSync } from "node:fs";
import { openMaster } from "./payload.mjs";
import { readBookFile } from "./booksync.mjs";   /* the order is the book's, not this file's */
import { forecastKept } from "./forecast-log.mjs";
import { resolve, dirname, join } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/* THE COMMITTED BOOK IS `BASE_*`, NOT `sales`. The desk keeps two copies of the moving
 * parts: `BASE_SALES` and friends are deep copies taken at load, and `sales` is that copy
 * with the uncommitted queue folded over it by applyOverlay(). They are equal only while the
 * queue is empty. Reading `sales` would therefore treat PROVISIONAL rows as committed the
 * moment anything is queued. Left of the colon is the name in the store; right is the
 * declaration to read from the desk. */
export const LEDGER = {
  PRODUCTS: "PRODUCTS", PROD_ORDER: "PROD_ORDER",
  opening: "opening", PROD_OPENING: "PROD_OPENING", STATED_STOCK: "STATED_STOCK",
  /* WHEN EACH SHELF WAS LAST COUNTED. Part of the book, not metadata: it is the
     difference between a figure somebody looked at and a figure the arithmetic produced.
     A roll never moves it. */
  COUNT_ON: "COUNT_ON",
  COUNTS: "COUNTS",   /* every count as taken, the leak's measurement */
  purchases: "BASE_PURCHASES",
  sales: "BASE_SALES",
  contacts: "BASE_CONTACTS",
  selfUseLog: "BASE_SELFUSE",
  lostDemand: "BASE_LOST",
  /* READ THE COMMITTED COPY, as refunds do. The overlay puts a queued loan into the
     live list, so reading the live list would carry an unapproved loan into the store. */
  loans: "BASE_LOANS",
  supplierReceivable: "supplierReceivable",
  /* READ THE COMMITTED COPY, like sales and the board. Until this version the overlay
     never touched this list, so reading it live was safe. A cancelled paid order now books a
     payable into it, which means a queued-but-unapproved cancellation would otherwise put a
     provisional refund into the extract and from there into the store. The census caught it. */
  customerRefunds: "BASE_REFUNDS",
  roster: "roster", associates: "associates", partners: "partners", PEOPLE: "PEOPLE",
  /* who introduced whom where no row carries the referral stamp; a fact on his word */
  INTRODUCTIONS: "INTRODUCTIONS",
  /* where each party is on the map, a point to 0.01 degrees filed by Add ID, Amend ID or a place entry; renamed with its code */
  PLACED: "PLACED",
  /* each customer's held figure per product (a % lift on the Set Price, 0 to 2), set on the phone and folded; renamed with its code */
  TIER_OF: "TIER_OF",
  AWARDS: "AWARDS",
  /* each associate's stated position at the switch to the step at landed cost, written once by tools/reward-open.mjs
     and by the fold the day a customer becomes an associate; the walk counts from it */
  REWARD_OPEN: "REWARD_OPEN",
  /* ONE MAP, product to its live quote. It was supplierQuote (salt, implicitly) and
     oilQuote, two top-level keys named after their products and the one per-product thing in
     this book that was not a map, with the desk's QUOTES an accessor over the pair. QUOTES is
     a record now, so it moved here out of NOT_LEDGER in tools/ledger.mjs. */
  QUOTES: "QUOTES",
  COST_RULE: "COST_RULE",
  /* read the COMMITTED copy, like sales and selfUseLog. PRICE_SET carries the overlay once a
     price edit is queued, and the extract must never see a change nobody has approved. */
  PRICE_SET: "BASE_PRICESET",
  CASH_COUNT_RETIRED: "CASH_COUNT_RETIRED",
  ONE_OFFS: "ONE_OFFS",
  QUEUE_COMMITTED: "QUEUE_COMMITTED",
  /* his market switch and re-anchored points (the price band's version 2), read through MARKET_BOOK so a book with none reads {} */
  MARKET: "MARKET_BOOK",
};
export const LEDGER_KEYS = Object.keys(LEDGER);

/* ============ THE ONE PLACE THE DATA FOLDER IS NAMED ============
   salt_bio.json, salt_vault.json, menu_secret.txt and the two queue files live outside this repo,
   by the hard rule at the top of CLAUDE.md.
   ONE CONSTANT, AND THE TOOLS FAIL LOUDLY RATHER THAN CREATING A FOLDER. A missing data folder
   means it has moved, and inventing it hides exactly the fact worth knowing: a queue written into a
   dead path reports success while the real queue sits elsewhere.
   The data home is System\Code\Vault\salt, the default here; SALT_DATA overrides it. A default that
   points at a folder no longer there makes the gate's name check say "not on this machine" and pass.
   "The data home" in a tool's words is this folder. The default is built from the home folder, so
   this file, in a public repo, spells no user folder. */
export const DATA_DIR = process.env.SALT_DATA || join(homedir(), "Claude", "System", "Code", "Vault", "salt");

/* OFF THE LAPTOP, THE TOOLS STOP LOUDLY ELSEWHERE: a machine that marks itself as CI (GitHub Actions sets CI and
   GITHUB_ACTIONS, Cloudflare Workers Builds sets CI and WORKERS_CI) or a cloud Claude session. Only there may a
   missing directory stand the name check down; anywhere else is the laptop, where a missing salt_bio.json means
   the data home moved. A marker set to "", "0" or "false" marks nothing (CI=false must not stand the scan down). */
const marked = (v) => typeof v === "string" && v !== "" && v !== "0" && v.toLowerCase() !== "false";
export const offLaptop = (env = process.env) => ["CI", "GITHUB_ACTIONS", "WORKERS_CI", "CLAUDE_CODE_REMOTE"].some((k) => marked(env && env[k]));
/* WHETHER THE NAME CHECK RUNS, stated once for the gate (tools/ledger.mjs) and the suite: "scan" with the directory there,
   "skip" without it off the laptop (the check needs the plaintext, which never leaves it), "refuse" without it on the laptop */
export const nameScanVerdict = (exists, env = process.env) => (exists ? "scan" : offLaptop(env) ? "skip" : "refuse");
/* the refusal's words: the file, the folder it was looked for in, and the fixes */
export const nameScanRefusal = (dir = DATA_DIR) => [
  `REFUSED: salt_bio.json is not in the data home, ${dir}, so the name check cannot run, and on the laptop a check that cannot run does not pass.`,
  "  Put the file back in that folder, or set SALT_DATA to the folder that holds it; then run  node tools/pull-vault.mjs",
  "  Never set CI on the laptop to get past this: CI marks a machine that is not the laptop, where the check stands down, since the directory never leaves the laptop."];
/* HOW MANY NAMES A DIRECTORY'S TEXT HOLDS, 0 for one that will not parse: on the laptop a directory that holds none checks nothing,
   and passes as "0 checked" (the P5 review), so the gate and section 1e refuse it as they refuse a missing one */
export const namesIn = (text) => { try { const j = JSON.parse(String(text).replace(/^﻿/, "")); return Object.keys((j && j.bio) || {}).length; } catch (e) { return 0; } };
export const noNamesRefusal = (dir = DATA_DIR) => [
  `REFUSED: salt_bio.json in the data home, ${dir}, holds no names, so the name check would check nothing, and on the laptop that does not pass.`,
  "  Bring the directory level:  node tools/pull-vault.mjs  (or set SALT_DATA to the folder that holds the full file)."];
/* the words for a data home that is not there, for every tool that would otherwise write into it */
export const noDataHome = (dir = DATA_DIR) => [
  `REFUSED: the data home ${dir} does not exist, and no tool creates it: a missing folder means it moved, and a new empty one would hide that. Nothing was written.`,
  "  Put the folder back, or set SALT_DATA to the folder that holds the files."];

/* Lists of records, as against single values. Rows go in `entry`, the rest in `state`. */
export const COLLECTIONS = ["sales", "purchases", "loans", "contacts", "selfUseLog",
  "lostDemand", "customerRefunds", "ONE_OFFS"];

export const META_KEYS = ["LAST_UPDATED", "evolution"];

/* SALT LEADS. Standing instruction: every list, table and payload
 * shows salt before oil wherever the two appear separately. PROD_ORDER in the master states
 * it and everything there derives from that one line; this is the same answer for anything
 * built out here, so no tool has to decide the order for itself.
 *
 * IT IS READ FROM THE BOOK, NOT TYPED HERE. A second statement of what the book already states
 * means a product cannot be added without editing both in step, and the one that drifts does it
 * silently, the fault the LEDGER map above is guarded against by its own check. tools/d1.mjs
 * compares the STORE's copy against the book rather than against a line in this file. Cached on
 * first use: the book is a megabyte and bySalt is called once per comparison. */
let _prodOrder = null;
export function prodOrder() {
  if (!_prodOrder) {
    const b = readBookFile();
    if (!Array.isArray(b.PROD_ORDER) || !b.PROD_ORDER.length) throw new Error("the book states no PROD_ORDER");
    _prodOrder = b.PROD_ORDER.slice();
  }
  return _prodOrder;
}
export const bySalt = (a, b) => {
  const o = prodOrder();
  const i = o.indexOf(a), j = o.indexOf(b);
  return (i < 0 ? 99 : i) - (j < 0 ? 99 : j);
};

/* Read a global by name. The desk's data is declared with `const` at the top level of a
   classic script, so it lives in the global LEXICAL environment and is not a property of
   window; `window.eval` reaches it, a property lookup does not. */
export function reader(w) {
  return function read(name) {
    try { return { ok: true, value: w.eval(name) }; }
    catch (e) {
      if (name in w) return { ok: true, value: w[name] };
      return { ok: false, why: String((e && e.message) || e) };
    }
  };
}

/* ONE READ OF THE PAGE HOLDS THE PAGE'S OWN MEMO FOR ITS LENGTH, through the page's own taskMemo. Outside a render the page keeps
 * nothing, so a reader of the dynamic Median works out the same 57 days of cover on every ask: the snapshots below asked for 66
 * distinct days about 119,000 times, and an extract took 100 to 140 s. taskMemo opens the memo before the function runs and drops it
 * in a finally, and a read is one synchronous evaluation in which nothing writes the book, so nothing kept can be older than the read
 * itself, and HOLD keeps none for the next. (pricingSnapshot's readings of one book share a memo of their own, opened and dropped
 * there.) HOLD is the text of that call, for a function written in the page's own text; heldRead wraps the text of an expression. A
 * window with no taskMemo (a stub, an older master) reads it bare, the same figures. */
export const HOLD = "(typeof taskMemo==='function'?taskMemo:function(f){return f();})";
export const heldRead = (expr) => HOLD + "(function(){return (" + expr + ");})";

/* WORDS THAT ARE IN THE DIRECTORY BUT ARE NOT NAMES.
 *
 * The leak check searches the built desk for every name in salt_bio.json, case-insensitively.
 * That is right for a person and wrong for the entries which are admissions rather than
 * names: "TBC" where a location was never known, and "General" on a downsell buyer, which is
 * what this desk calls an unnamed buyer rather than anybody's name. Left in, every ordinary
 * use of the word is reported as a leak, including the note reading "to a general downsell
 * buyer" on the very row explaining there is no name to leak. A gate that cries wolf on its
 * own vocabulary is one people learn to wave through.
 *
 * IT LIVES HERE BECAUSE THERE WERE TWO COPIES AND THEY DRIFTED. tools/ledger.mjs and
 * test/verify.mjs each carried their own list; "general" was added to the first and the
 * second went on failing, which is precisely the silent divergence book.mjs exists to stop.
 * One definition, both importers, and a test that asserts neither keeps a private copy. */
/* "to be confirmed" is what TBC stands for, written out. Add ID has filed it as
 * the place of a buyer registered before their location was known, and the note on s134 says the
 * same words about another such buyer, so the scan failed closed on the one row being honest that
 * there is no place to leak. The same reason "tbc" is here. */
export const NAME_STOPWORDS = new Set(["tbc", "to be confirmed", "unknown", "n/a", "na", "none", "-", "general"]);

/* AND A SECOND LIST, WHICH IS A DIFFERENT AND WORSE PROBLEM, SO IT IS KEPT APART.
 *
 * The words above are not names at all. These ARE names, and are also ordinary words the
 * desk uses in its own furniture: a party called Max against a column headed "Max revenue".
 * Skipping them means a real party is NOT being checked for, which is a genuine hole, not a
 * tidy-up. It is accepted only because the alternative is worse: the gate fails on every
 * build, and a gate that always fails is a gate that gets commented out.
 *
 * THE PRICE IS PAID OUT LOUD. Both callers print what they skipped on every run, so nobody
 * can read a pass as "no name appears" when it means "no name appears except these". Keep
 * this list as short as it can possibly be, and prefer renaming the column to adding a word.
 * A three-letter name is the worst case; anything longer should be argued about first. */
export const NAME_COLLISIONS = new Set(["max", "min"]);
/* AREA NAMES SHOW ON THE MAP, so an official district, mukim, bandar or pekan name is
 * public geography. This is every form the desk draws one in, lower-cased: the district, an area's short name, and its
 * kind with the name. A leak check exempts a directory word only when it IS one of these, never when it contains one. */
export function areaNameSet(areas) {
  const out = new Set(), cap = (k) => k.charAt(0).toUpperCase() + k.slice(1);
  for (const d of (areas && areas.districts) || []) out.add(d.name.toLowerCase());
  for (const a of (areas && areas.areas) || []) { out.add(a.short.toLowerCase()); if (a.kind) out.add((cap(a.kind) + " " + a.short).toLowerCase()); }
  return out;
}

/* A PARTY'S LOCALITY IS PUBLIC. It is filed as the third element of the party's point in
 * PLACED and shown on Coverage for everyone, so a directory place that IS a filed locality is not a leak. Lower-cased; a leak
 * check exempts a word only when it equals one, never when it contains one, and a name is never exempted by it. */
export function publishedLocalities(book) {
  const out = new Set();
  for (const g of Object.values((book && book.PLACED) || {})) if (Array.isArray(g) && typeof g[2] === "string" && g[2].trim()) out.add(g[2].trim().toLowerCase());
  return out;
}

/* THE PRICING SNAPSHOT, and it exists so the cloud drafter is never a second engine.
 *
 * A drafter has to answer two things about a proposed row: what the salt cost, and whether the
 * price clears the floor. Both are the desk's own arithmetic. Recomputing them in a Worker is
 * exactly the drift `data.json` was built to prevent, and the drift would land on the two
 * figures an approval screen is read for. So the desk computes them, through its own
 * functions, and the cloud reads the answers.
 *
 * IT IS ASSEMBLED HERE RATHER THAN ADDED TO THE MASTER. The master is the trading desk and it
 * should not grow a function for the cloud's convenience; every call below is one the desk
 * already makes for itself. Anything missing comes back null, because a drafter that knows it
 * cannot price a row is useful and one that guesses is not.
 *
 * IT IS A SNAPSHOT AND GOES STALE like every other mirrored value: it is re-taken on the same
 * pass that re-seeds the store, and it carries the version it was taken at so a reader can
 * tell. A drafter comparing it against a newer master should flag rather than proceed. */
/* THE OPEN ORDERS, AS THE DESK ITSELF SEES THEM.
 *
 * Same rule and same reason as pricingSnapshot above: the drafter needs to know what is still
 * outstanding against a row before it can describe an amendment to it, and working that out in
 * a Worker would put a second copy of txPaid, txEffDeliv, poCash and poRecvUnits in a second file.
 * Three separate attempts at exactly that arithmetic were wrong on the first real rows on 20
 * Aug, all in the same way: raw fields read with the wrong ruler. So it is not recomputed. The
 * desk answers, during the extract, and the answer is stored.
 *
 * DERIVED, NOT DECLARED, which is why it is not in LEDGER_KEYS: nothing in the master is named
 * OPEN, exactly as nothing in it is named PRICING. */
export function openSnapshot(w) {
  const read = reader(w);
  const call = (expr) => { const r = read(expr); return r.ok && typeof r.value !== "undefined" ? r.value : null; };
  /* phonePayload already builds this list, keyed by the desk's own ovKey and carrying the
     desk's own outstanding figures. Reusing it means there is one definition of "open" on this
     desk rather than two that agree until they do not. */
  const payload = call(heldRead("(typeof phonePayload==='function')?phonePayload():null"));
  const open = (payload && Array.isArray(payload.open)) ? payload.open : [];
  const byKey = {};
  for (const o of open) if (o && o.key) byKey[o.key] = o;
  /* THE POSITION TRAVELS WITH IT, for the same one-engine reason. A count needs to be shown
     against what the book says is on the shelf, and how much of that is already owed to
     somebody: a count short of the roll by units a customer has paid for is not ordinary
     shrinkage. The desk works that out; nothing downstream should work it out again. */
  const position = (payload && payload.position) || {};
  const countedOn = (payload && payload.countedOn) || {};
  return { at: new Date().toISOString(), count: open.length, byKey, position, countedOn };
}

/* V5b2: THE TERMS the desk Worker decides by, read out of the master's RULES: the ceiling on
   what a customer owes at once, and the term and the lock. A state key of its own, NEVER inside PRICING, whose digest
   tells a waiting preapproval's terms apart (src/drafter.js pricingOf). A master stating no ceiling carries none. */
export function termsSnapshot(w) {
  const r = reader(w)("JSON.stringify({ceiling:typeof RULES.creditCeilingRM==='number'?RULES.creditCeilingRM:null,holdDays:RULES.holdDays,lockDays:typeof RULES.lockDays==='number'?RULES.lockDays:null,lateResetRepeat:typeof RULES.lateResetRepeat==='number'?RULES.lateResetRepeat:null,lateWindowDays:typeof RULES.lateWindowDays==='number'?RULES.lateWindowDays:null})");
  if (!r.ok) throw new Error("the terms did not read: " + r.why);
  return JSON.parse(r.value);
}

/* THE SHELF AND WHAT IS COMMITTED AGAINST IT, per book, off the desk's own window: the
   units held and the engine's commitments (owed out plus agreed, nothing moved). The light is the engine's
   restockSupply over these two figures (tools/pricelist.mjs supplyLights), never worked out here. Beside them
   the book's measured demand, restockFor's coverDays and its median order as `usual`, null with no demand; and
   `agreed`, the committed units agreed with nothing moved, which can make a book Low on stock but never Out of
   stock. Set, read, put back, as pricingSnapshot does, because both figures are the active book's. Null where the
   desk will not read. */
export function supplySnapshot(w) {
  const r = reader(w)("(function(){var o={},keep=PROD;try{PROD_IDS.forEach(function(p){PROD=p;recompute();" + HOLD + "(function(){var rs=restockFor(p),live=rs&&!rs.empty;var cm=POSITION_ENGINE.commitments(pSales(p),currentStock);o[p]={shelf:currentStock,commit:cm.commitUnits,agreed:cm.promUnits,coverDays:live&&rs.coverDays!=null?+rs.coverDays:null,usual:live&&rs.buy&&rs.buy.median!=null?+rs.buy.median:null};});});}finally{PROD=keep;recompute();}return JSON.stringify(o);})()");
  return r.ok && typeof r.value === "string" ? JSON.parse(r.value) : null;
}

/* THE STOCK SALT ADMIN'S GLANCE READS, per book,
   measured here in the desk's own window and carried to the mirror as STOCK, so the Desk Worker and the Counter compute nothing (rule 1).
   shelf is the units held; free the On hand "Free to sell", the shelf less what is owed out; commit the engine's commitments; coverDays
   restockFor's own, null on a book with no demand; transit every lot not cancelled or written off less the engine's poRecvUnits, so a
   pending lot counts whole. No moment is minted: `today` is the desk's day and the seed hash leaves STOCK out (tools/d1.mjs SEED_UNDATED),
   since only folded rows move these figures and they move the collections too. Supply's window: set, read, put back.
   `light` is the engine's restockLight over the same shelf and commitments, the rule the Counter's sealed `supply` reads, so Salt
   Admin's Stock by book works nothing out; it is asked with the book's coverDays and median order too, as supplySnapshot asks it.
   `heat` is the snapshot engine's marketHeat, tight, soft or neutral off the day's supply step, the colour Salt Admin's screens take;
   it prices nothing. */
export function stockSnapshot(w) {
  const r = reader(w)("(function(){var o={},keep=PROD,two=function(n){return +(+n||0).toFixed(2);},C=snapCtx();try{PROD_IDS.forEach(function(p){PROD=p;recompute();" + HOLD + "(function(){var rs=restockFor(p),"
    + "t=pPurch(p).filter(function(x){return !x.cancelled&&!x.defaulted;}).reduce(function(a,x){return a+Math.max(0,(+x.qty||0)-poRecvUnits(x));},0);"
    + "var cm=POSITION_ENGINE.commitments(pSales(p),currentStock),cu=cm.commitUnits;"
    + "o[p]={shelf:two(currentStock),free:two(currentStock-defUnits),commit:two(cu),light:POSITION_ENGINE.restockLight(currentStock,cu,{agreed:cm.promUnits,coverDays:rs&&!rs.empty?rs.coverDays:null,usual:rs&&!rs.empty&&rs.buy?rs.buy.median:null}),"
    + "coverDays:rs&&!rs.empty&&rs.coverDays!=null?+rs.coverDays:null,transit:two(t),heat:SNAPSHOT_ENGINE.marketHeat(C,p)};});});}finally{PROD=keep;recompute();}"
    + "return JSON.stringify({today:TODAY.toISOString().slice(0,10),books:o});})()");
  if (!r.ok || typeof r.value !== "string") throw new Error("the stock did not read: " + (r.why || "no value"));
  return JSON.parse(r.value);
}

/* WHAT THE DESK FORECASTS, per book, measured here in the desk's own window as STOCK
   is, since restockPlan's forecast needs the master's gathered inputs (rhythm, names due, holidays: restockForNow) and nothing else holds
   them. d7, d14, d28 are the run rate's units over the next 7, 14 and 28 days, use7, use14, use28 the larger of that and the names due (the
   figure the Desk buys against); base units a day; free and lead as restockFor read them. A book with no demand is null. The day's export
   keeps one a week in ledger/forecast-log.json (tools/book-export.mjs forecastLog) for MEASURE_ENGINE.forecastScore. Set, read, put back. */
export function forecastSnapshot(w) {
  const r = reader(w)("(function(){var o={},keep=PROD;try{PROD_IDS.forEach(function(p){PROD=p;recompute();" + HOLD + "(function(){var rs=restockFor(p);"
    + "if(!rs||rs.empty){o[p]=null;return;}var f=rs.forecast;"
    + "o[p]={base:rs.base,d7:f.d7.run,use7:f.d7.use,d14:f.d14.run,use14:f.d14.use,d28:f.d28.run,use28:f.d28.use,coverDays:rs.coverDays!=null?+rs.coverDays:null,free:rs.free,lead:rs.lead,"
    /* Wave 1, item 6: what the cash plan needs and the Worker must not judge: the last 60 days' price a unit (planMonth's), the book's median
       days from handover to paid over its closed orders (payDelays), and the next lot restockPlan sizes, on the day the free units reach the
       reorder point */
    + "price60:(function(){var since=new Date(TODAY.getTime()-60*86400000),u=0,rm=0;pricedSales.forEach(function(s){if(s.date&&new Date(s.date)>=since&&(+s.qty||0)>0&&txGoods(s)>0&&!s.gift&&!s.goodwill&&!s.rebate){u+=+s.qty;rm+=txGoods(s);}});return u>0?+(rm/u).toFixed(2):null;})(),"
    + "payDelay:(function(){var seen={},d=[];pSales(p).forEach(function(s){var c=s&&s.customer;if(!c||seen[c])return;seen[c]=1;POSITION_ENGINE.payDelays(pSales(p),c,TODAY.toISOString().slice(0,10),{}).forEach(function(x){if(!x.open&&isFinite(x.days))d.push(x.days);});});"
    + "if(!d.length)return null;d.sort(function(a,b){return a-b;});var h=d.length>>1;return d.length%2?d[h]:Math.round((d[h-1]+d[h])/2);})(),"
    + "nextLot:rs.lot&&rs.need>0&&+rs.lot.total>0?{day:rs.reachDate,units:+rs.lot.qty,rm:+rs.lot.total}:null};});});}"
    + "finally{PROD=keep;recompute();}return JSON.stringify({today:TODAY.toISOString().slice(0,10),creditDays:RULES.creditDays,books:o});})()");
  if (!r.ok || typeof r.value !== "string") throw new Error("the forecast did not read: " + (r.why || "no value"));
  return JSON.parse(r.value);
}

/* THE REWARD SCHEME the desk Worker spends a reward by. REWARD is a rule, so it is not a ledger
   key and the mirror carried none: engine rewardAccount answered "no configured reward" to every Worker road that spends one
   (the Maker redemption and offset, the queue's and the fold's reservation checks). A state key of its own, read out of the
   master like TERMS, never inside PRICING. */
export function rewardSnapshot(w) {
  const r = reader(w)("JSON.stringify({stated:REWARD.stated})");
  if (!r.ok) throw new Error("the reward scheme did not read: " + r.why);
  return JSON.parse(r.value);
}


/* a card's title is the desk's markup: tags off, entities back */
const plain = (t) => String(t).replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const obsList = (list) => Array.isArray(list) ? list.map((o) => ({ ...o, title: plain(o.title) })) : null;
export function pricingSnapshot(w) {
  const read = reader(w);
  const call = (expr) => { const r = read(expr); return r.ok && typeof r.value !== "undefined" ? r.value : null; };
  const numOrNull = (v) => (typeof v === "number" && Number.isFinite(v)) ? +v.toFixed(4) : null;
  const products = call("PROD_ORDER") || ["salt"];
  const sizes = call("PRICE_TIERS && PRICE_TIERS.sizes") || [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6.25, 12.5];

  const byProduct = {};
  for (const p of products) {
    /* PROD is the desk's own active-product global and every pricing function reads it, so it
       is set, read, and put back. Restoring it matters: this runs inside the extract, and
       leaving the desk on the wrong book would silently change what is extracted next. */
    const before = call("PROD");
    let floors = null, repl = null, stockCost = null, inputs = null, sizesHere = sizes, ladder = null, cards = null, rungs = null, lift = null, suggest = null, habits = null, buyers = null, test = null, align = null;
    try {
      /* PROD was assigned bare and the walk was never re-run, so
         every walk-derived global stayed on the PREVIOUS book and all twenty-four oil floors came
         out wrong. This is the production path: it is what the D1 mirror carries and what the
         below-floor flag is read against, so the snapshot must be taken on the book it names. */
      w.eval("PROD=" + JSON.stringify(p) + ";if(typeof recompute==='function')recompute();");
      /* one book's reads share one render memo, as a render does, so the market walk is made once a book, not once a card */
      w.eval("if(typeof RENDER_MEMO!=='undefined')RENDER_MEMO={};");
      stockCost = numOrNull(call("stockCostFor(" + JSON.stringify(p) + ")"));
      repl = numOrNull(call("replCost()"));
      /* THE ENGINE'S OWN INPUTS, so the drafter can price any size with the module rather
         than read the nearest carded floor. Read as JSON so nothing from the window leaks through. */
      inputs = { cost: JSON.parse(w.eval("JSON.stringify(pxInputs())")), policy: JSON.parse(w.eval("JSON.stringify(pxPolicy())")) };
      /* THE SIZES ARE THIS BOOK'S. `sizes` above was read once before the loop, so
         oil's floors were keyed by salt's 0.5 to 12.5 while oil sells 10 to 50, and the drafter's
         carded fallback for a 30 unit oil order read the 12.5 floor. recompute() has just rebuilt
         PRICE_TIERS for this product; read it now, and carry it so the price list can too. */
      sizesHere = call("PRICE_TIERS && PRICE_TIERS.sizes") || sizes;
      /* A6: the rungs the desk's own board table lists (shSizes: the book's sizes cut to boardBy), hidden ones included, for Maker's printed-sizes input */
      rungs = call("typeof shSizes==='function'?shSizes():null");
      /* every regular's habit (the price band's version 3), as the engine's pricing() carries it */
      habits = call("(function(){try{var h=SNAPSHOT_ENGINE.habits(snapCtx()," + JSON.stringify(p) + ");return h.length?SNAPSHOT_ENGINE.habitMap(h,snapCtx()," + JSON.stringify(p) + "):null;}catch(e){return null;}})()");
      /* each customer's reading off their newest order, as the engine's pricing() carries it; nothing prices from it */
      align = call("(function(){try{return SNAPSHOT_ENGINE.alignMap(snapCtx()," + JSON.stringify(p) + ")||null;}catch(e){return null;}})()");
      test = call("(function(){try{var t=SNAPSHOT_ENGINE.testOf(snapCtx()," + JSON.stringify(p) + ");return t?{q:t.q,rm:t.rm,week:t.week,weeks:t.weeks,from:t.from}:null;}catch(e){return null;}})()");
      buyers = call("(function(){try{return SNAPSHOT_ENGINE.newBuyers(snapCtx()," + JSON.stringify(p) + ")||null;}catch(e){return null;}})()");
      /* Ambassador and the tiers at this book's rungs, the prices the customer's page quotes from */
      /* `fixed` TRAVELS WITH THE ROW. A product priced by a stated board says so on its
         own ladder rows, and this map dropped the flag, so the customer's price list could not tell a
         one-price board from a tier index that had gone out of range and returned every oil size as
         unpriced. A signal that has to be looked up a second time is a signal that will disagree. */
      ladder = (call("typeof fiveTiersNow==='function'?fiveTiersNow():null") || []).map((r) => Object.assign({ q: r.q, prices: r.prices, fixed: !!r.fixed }, r.drift ? { drift: true } : {}));
      /* S11 11.1: EVERY CUSTOMER'S CARD at every size the board shows, the desk's own cardQuote, so the order card's
         preview can set a customer's card beside what their page quoted without the Worker pricing anything.
         [size, price] pairs by code; a code the desk quotes nothing is left out. */
      cards = call("(function(){if(typeof cardQuote!=='function'||typeof tierCustomers!=='function')return null;var o={};tierCustomers().forEach(function(id){var r=[];shownSizes(PROD).forEach(function(q){var x=cardQuote(id,q);if(x!=null&&isFinite(x))r.push([q,x]);});if(r.length)o[id]=r;});return o;})()");
      /* EACH CUSTOMER'S DRIFT on a drift book, the desk's own driftOf, so the
         price list's grid and the desk Worker's card at a size off the board are the engine's quoteAt on the same inputs the
         cards above were struck on. The rule travels in the policy (pxPolicy carries TIER_RULE, its grid with it). */
      /* the map is `lift` now (a held % lift, 0 to 2, or 0; a partner 'partner'), so an old reader finds nothing and falls back to the board;
         `suggest` is the engine's suggested % for each customer with its short reason, {pct, why}, and prices nothing. */
      lift = call("(function(){var pb=typeof pctBook==='function'?pctBook(PROD):typeof driftBook==='function'&&driftBook(PROD);if(!pb||typeof tierCustomers!=='function')return null;var o={};tierCustomers().forEach(function(id){if(isPartner(id)){o[id]='partner';return;}var d=driftOf(id,PROD);if(d&&typeof d.d==='number'&&isFinite(d.d))o[id]=d.tier||d.d;});return o;})()");
      suggest = call("(function(){if(typeof driftBook!=='function'||!driftBook(PROD)||typeof tierCustomers!=='function')return null;var o={};tierCustomers().forEach(function(id){if(isPartner(id))return;var g=suggestOf(id,PROD);if(g&&typeof g.pct==='number'&&isFinite(g.pct))o[id]={pct:g.pct,why:PRICING_ENGINE.suggestWhy(g).join(', ')};});return o;})()");
      floors = {};
      for (const q of sizesHere) {
        floors[q] = { floor: numOrNull(call("floorTotal(" + q + ")")) };   // one floor per size
      }
    } catch (e) { /* a product the desk cannot price yields nulls, which the drafter must handle */ }
    finally { try { w.eval("if(typeof RENDER_MEMO!=='undefined')RENDER_MEMO=null;"); } catch (e) { } if (before != null) { try { w.eval("PROD=" + JSON.stringify(before) + ";if(typeof recompute==='function')recompute();"); } catch (e) { } } }
    /* the day's market move, its reason and his switch, the engine's pricing() field, for the drafter, Salt Admin and the price list's reader;
       on a dynamic Median day its 1 unit and scale too, as the engine's field carries them */
    const market = call(heldRead("(function(){try{var m=SNAPSHOT_ENGINE.marketOf(snapCtx()," + JSON.stringify(p) + ");return m?Object.assign({day:m.day,k:m.k,on:m.on!==false&&!m.before,why:SNAPSHOT_ENGINE.marketWhy(m)},m.dynamic?{dynamic:SNAPSHOT_ENGINE.dynamicSaid(m.dynamic)}:{}):null;}catch(e){return null;}})()"));
    byProduct[p] = Object.assign({ stockCost, replCost: repl, floors, inputs, sizes: sizesHere, rungs, ladder, cards, partners: call("typeof partners!=='undefined'?partners.slice():[]") }, lift ? { lift, suggest } : {}, market ? { market } : {}, habits ? { habits } : {}, align ? { align } : {}, test ? { test } : {}, buyers ? { buyers } : {});
  }

  return {
    /* no takenAt. It was minted per extract and read nowhere, so the same book gave two PRICINGs and the
       Book's parity could not match git's; tools/d1.mjs and src/book.js still strip one from an older extract */
    sizes,
    ref: call("REF"),                       // the markup-on-cost ladder: floor, good, great, ceiling
    shrinkAttrib: call("SHRINK_ATTRIB"),
    /* A5: the Whiteboard's live observations as the desk reads them, id and words only, for Counter Maker to list and hush */
    obs: obsList(call(heldRead("(function(){try{return typeof observations==='function'?observations().live.map(function(o){return {id:o.id,sev:o.sev,title:String(o.title)};}):null;}catch(e){return null;}})()"))),
    /* how each customer buys each product, the desk's own reading, so the price list and the drafter read the same
       profile the desk shows rather than working one out of their own. Prices nothing yet. */
    profileOf: call("(function(){if(typeof buyerProfile!=='function')return null;var o={},keep=PROD;try{tierCustomers().forEach(function(id){PROD_IDS.forEach(function(p){var f=buyerProfile(id,p);if(f){o[id]=o[id]||{};o[id][p]=f;}});});}finally{PROD=keep;}return o;})()"),
    profileRule: call("typeof PROFILE_RULE!=='undefined'?PROFILE_RULE:null"),
    byProduct
  };
}


/* ---- THE ASSOCIATES' REPORT CARD -------------------------
 * What each associate did for him and what they have earned, per product, taken from the desk's
 * own readers so nothing is worked out twice: networkStats for the three streams and the stars,
 * rebateApplied for what they have drawn, isDeparted and canRedeem for whether it is theirs to
 * take. It runs the way pricingSnapshot runs, because networkStats reads PROD: set it, read it,
 * put it back.
 *
 * NO MARGIN CROSSES. `marginMine`, `marginIntro`, `marginTotal`, `nMine`, `nIntro`, `r3x` and the
 * reward's own unit are every one of them a margin figure or a divisor of one, and the phone
 * payload drops `toNext` for exactly that reason. What travels is UNITS and the amount a
 * customer paid, which he already sees on a statement, plus a percentage: `next` is how far
 * through the current unit they are, which is a ratio and not an amount. ASSOC_FIELDS is the
 * whitelist, and the suite reads it against what comes out.
 * CODES ONLY, and nothing from PEOPLE.departed but the fact of it: a reason or a memorial is his
 * note about a person, and this is read on a page a person opens.
 * EVERY BOOK'S SALES PROGRESS; THE REWARD ON THE TIERED BOOKS ONLY (rewards are solely for salt, and
 * associates see all books but just their sales progress): both cards loop every book, and `reward` is filled only on a book the desk's own tieredBooks() names,
 * salt where the window has none, and is null on every other, whatever networkStats says. */
export const ASSOC_FIELDS = ["id", "founder", "partner", "rank", "bought", "soldFor", "onward", "introduced",
  "referred", "share", "stars", "departed", "reward"];
export const REWARD_FIELDS = ["earned", "taken", "left", "next", "held", "r3"];   /* r3: how many first-week orders of people they brought in counted, a count (plan version 6) */
export function associateSnapshot(w) {
  const read = reader(w);
  const call = (expr) => { const r = read(expr); return r.ok && typeof r.value !== "undefined" ? r.value : null; };
  const products = call("PROD_ORDER") || ["salt"], tiered = call("tieredBooks()") || ["salt"];
  const before = call("PROD");
  const out = [];
  try {
    for (const p of products) {
      w.eval("PROD=" + JSON.stringify(p) + ";if(typeof recompute==='function')recompute();");
      const rows = JSON.parse(w.eval(`JSON.stringify((function(){
        if(typeof networkStats!=='function') return [];
        return networkStats().map(function(r){
          var taken = typeof rebateApplied==='function' ? +(+rebateApplied(r.id)).toFixed(2) : 0;
          var earned = +(+r.earned).toFixed(2);
          /* how far through the next unit, as a share of one: the unit itself is a margin figure
             and does not travel, so the ratio is worked out here and only the ratio leaves */
          var next = (r.unit && r.toNext != null) ? Math.max(0, Math.min(1, +(1 - r.toNext / r.unit).toFixed(3))) : null;
          return {
            id: r.id,
            founder: r.kind === 'R0',
            partner: !!r.partner,   /* the title Partner, after the Co-Founder and ahead of the numbered associates, with no rank (the desk's networkStats) */
            rank: r.rNum || null,
            bought: +(+r.direct).toFixed(2),
            soldFor: +(+r.indirect).toFixed(2),
            onward: r.dsResell || 0,
            introduced: +(+r.r3).toFixed(2),
            referred: (r.referrals || []).length,
            share: +(+r.share).toFixed(1),
            stars: r.starN || 0,
            departed: typeof isDeparted==='function' ? !!isDeparted(r.id) : false,
            reward: r.unit == null ? null : {
              earned: earned, taken: taken, left: +(earned - taken).toFixed(2), next: next,
              held: typeof canRedeem==='function' ? !canRedeem(r.id) : false, r3: r.walk && +r.walk.r3 > 0 ? +r.walk.r3 : 0
            }
          };
        });
      })())`));
      out.push({ product: p, name: call("PRODUCTS && PRODUCTS[" + JSON.stringify(p) + "] && PRODUCTS[" + JSON.stringify(p) + "].name") || p,
        rows: tiered.includes(p) ? rows : rows.map((r) => Object.assign(r, { reward: null })) });
    }
  } finally {
    if (before != null) { try { w.eval("PROD=" + JSON.stringify(before) + ";if(typeof recompute==='function')recompute();"); } catch (e) { /* the extract goes on */ } }
  }
  return { at: new Date().toISOString(), products: out };
}

/* ---- AN ASSOCIATE'S OWN CARD ---------------------------
 * "Associates see their own live report card, by month, from the start." That is a DIFFERENT
 * document from associateSnapshot above, which is HIS view of every associate and is served only
 * behind Access: this one is sealed onto one associate's own record and opens with their password.
 * Two functions rather than one, deliberately, because the two audiences are different and the
 * whitelist that guards his card would have to be widened to carry dated lines.
 *
 * WHAT IS LEFT OFF, AND WHY. `share` is a ratio against the WHOLE book's revenue, so an associate
 * holding their own amounts and their own share can solve for his total revenue; `stars` are bands of
 * that same share and give a range of it; `rank` is a position among other people. None of the
 * three is theirs to know, and none is needed to tell them what they did. The reward's distance to
 * the next unit travels as a SHARE of one unit, exactly as it does on his card, because the unit
 * is a margin figure. No margin, no cost, no floor, no other party.
 *
 * BY MONTH, FROM THE START, so the lines are DATED and the page filters them with the same month
 * strip a statement uses. Nothing here windows anything: the whole history travels and the
 * reader chooses, which is the rule for everything a customer sees.
 */
export const CARD_LINE_FIELDS = ["date", "kind", "qty", "rm"];
export const CARD_SUM_FIELDS = ["bought", "soldFor", "onward", "introduced", "referred"];

/* an associate tracks a cash loan their sales clear, so the card carries each open one as the day it was lent, what was lent,
   what came back in cash, what their sales have cleared and what is still owed, in figures, and cleared, the share of what is still owed their sales
   already cover (the engine's loanSales through the master's loanSalesAll). The margin behind the share never crosses, as nothing else on the card
   does: the share goes down to a step of 5% (CARD_LOAN_STEP), so what is still owed times the share cannot be read back into their margin between
   two clearings closer than a twentieth of three times what is owed (review M1). What their sales cleared is lent less back less owed, which the
   card says already. */
export const CARD_LOAN_FIELDS = ["date", "lent", "back", "bySales", "owed", "cleared"];
export const CARD_LOAN_STEP = 0.05;
/* who gets a card for a loan: each associate or partner with an open cash loan their sales clear */
export function loanCardParties(w) {
  const r = reader(w)("JSON.stringify(typeof loanSalesAll==='function'?loanSalesAll().filter(function(x){ return !x.settled&&x.owed>0.004; }).map(function(x){ return x.party; }):[])");
  return r.ok && typeof r.value === "string" ? [...new Set(JSON.parse(r.value))] : [];
}
export function associateCard(w, code) {
  const read = reader(w);
  const call = (expr) => { const r = read(expr); return r.ok && typeof r.value !== "undefined" ? r.value : null; };
  /* every book, the reward on a tiered book alone, as his card above (F9 revised) */
  const products = call("PROD_ORDER") || ["salt"], tiered = call("tieredBooks()") || ["salt"];
  const before = call("PROD");
  const out = [];
  try {
    for (const p of products) {
      w.eval("PROD=" + JSON.stringify(p) + ";if(typeof recompute==='function')recompute();");
      const one = JSON.parse(w.eval(`JSON.stringify((function(){
        var id = ${JSON.stringify(code)};
        if(typeof networkStats!=='function') return null;
        var r = networkStats().filter(function(x){ return x.id === id; })[0];
        if(!r) return null;
        /* THE LINES ARE THE ROWS THEMSELVES, dated, so the month strip has something to filter.
           Their own purchases and the sales that went through their bucket, and nothing of anybody
           else's: ownerOf maps a bucket back to its owner, which is the one rule for whose a row is. */
        var lines = [];
        /* THE SAME BASIS AS THE SUMMARY ABOVE IT, which is pricedSales: a line a reader can add up
           to something the summary contradicts is worse than no line at all. A pending order is on
           their statement, which is where a pending order belongs. */
        (typeof pricedSales !== 'undefined' ? pricedSales : []).forEach(function(s){
          if(s.total == null || s.cancelled) return;
          var mine = (s.customer === id && s.rev !== 'R2');
          var through = (typeof ownerOf === 'function' && ownerOf(s.customer) === id && s.rev === 'R2');
          if(!mine && !through) return;
          lines.push({ date: s.date || null, kind: mine ? 'own' : 'onward',
            qty: +(+(s.qty || 0)).toFixed(3), rm: +(+s.total).toFixed(2) });
        });
        lines.sort(function(a,b){ var x=a.date||'', y=b.date||''; return x<y?1:x>y?-1:0; });
        var taken = typeof rebateApplied === 'function' ? +(+rebateApplied(id)).toFixed(2) : 0;
        var earned = +(+r.earned).toFixed(2);
        var next = (r.unit && r.toNext != null) ? Math.max(0, Math.min(1, +(1 - r.toNext / r.unit).toFixed(3))) : null;
        return {
          summary: {
            bought: +(+r.direct).toFixed(2), soldFor: +(+r.indirect).toFixed(2),
            /* THE COUNT IS THE LINES' OWN, not dsResell, which counts every R2 row including the
               pending and the cancelled: a figure a reader can disprove by looking six lines down is
               worse than no figure, and here the list is right there under it. */
            onward: lines.filter(function(l){ return l.kind === 'onward'; }).length,
            introduced: +(+r.r3).toFixed(2), referred: (r.referrals || []).length
          },
          reward: r.unit == null ? null : {
            earned: earned, taken: taken, left: +(earned - taken).toFixed(2), next: next,
            held: typeof canRedeem === 'function' ? !canRedeem(id) : false, r3: r.walk && +r.walk.r3 > 0 ? +r.walk.r3 : 0
          },
          lines: lines
        };
      })())`));
      if (one) out.push(Object.assign({ product: p,
        name: call("PRODUCTS && PRODUCTS[" + JSON.stringify(p) + "] && PRODUCTS[" + JSON.stringify(p) + "].name") || p,
        unit: call("PRODUCTS && PRODUCTS[" + JSON.stringify(p) + "] && PRODUCTS[" + JSON.stringify(p) + "].unit") || "unit" }, one,
        tiered.includes(p) ? {} : { reward: null }));
    }
  } finally {
    if (before != null) { try { w.eval("PROD=" + JSON.stringify(before) + ";if(typeof recompute==='function')recompute();"); } catch (e) { /* the extract goes on */ } }
  }
  const loanRead = read("JSON.stringify(typeof loanSalesAll==='function'?loanSalesAll().filter(function(x){ return x.party===" + JSON.stringify(code)
    + "&&!x.settled; }).map(function(x){ return {date:x.date,lent:x.lent,back:x.cash,bySales:x.taken,owed:x.owed,cleared:Math.floor(x.cleared/" + CARD_LOAN_STEP + "+1e-6)*" + CARD_LOAN_STEP + "}; }):[])");
  const loans = (loanRead.ok && typeof loanRead.value === "string" ? JSON.parse(loanRead.value) : []).map((l) => ({ ...l, cleared: +(+l.cleared).toFixed(2) }));
  /* a card for an open loan though no book names them (a partner, or an associate before their first order): the loans alone (review L6) */
  return out.length || loans.length ? { at: new Date().toISOString(), products: out, ...(loans.length ? { loans } : {}) } : null;
}

/* ---- A CUSTOMER'S CARD (the loyalty unit) -----------------------------
 * A customer sees their progress to the next loyalty unit as a share of one, salt only, at two decimals, and nothing else: no units,
 * no step, no cost, no margin, no amount and no paused word (a pause shows as a share that stops rising). It is sealed as their card
 * under the same content key, off the same window as their prices. An associate, a partner, a supplier and a -R bucket carry none:
 * the walk does not run for them. */
export const LOYAL_FIELDS = ["next"];
export function customerCard(w, code) {
  const r = reader(w)("JSON.stringify(typeof loyalWalkOf==='function'?loyalWalkOf(" + JSON.stringify(code) + "):null)");
  const walk = r.ok && typeof r.value === "string" ? JSON.parse(r.value) : null;
  if (!walk || !walk.walks || !Number.isFinite(+walk.next)) return null;
  return { at: new Date().toISOString(), products: [{ product: "salt", loyal: { next: Math.max(0, Math.min(1, +(+walk.next).toFixed(2))) } }] };
}

/* One default, shared with payload.mjs by matching it, and overridable the same way. */
export const MASTER = process.env.SALT_MASTER ||
  resolve(REPO, "master", "salt_command.html");

/* Open the desk and hand back the book as the engine sees it. `close()` is the caller's. */
export async function readBook(masterPath = MASTER) {
  const { dom, w } = await openMaster(masterPath);
  const read = reader(w);
  const ledger = {}, missing = [];
  for (const key of LEDGER_KEYS) {
    const r = read(LEDGER[key]);
    if (!r.ok || typeof r.value === "undefined") { missing.push(key); continue; }
    ledger[key] = r.value;
  }
  const meta = {};
  for (const key of META_KEYS) {
    const r = read(key);
    if (r.ok && typeof r.value !== "undefined") meta[key] = r.value;
  }
  const version = (Array.isArray(meta.evolution) && meta.evolution[0] && meta.evolution[0].v) || null;
  /* Taken LAST, after every value above has been read, because it sets and restores the desk's
     active product and nothing else should be reading while it does. */
  ledger.PRICING = { ...pricingSnapshot(w), v: version };
  ledger.OPEN = { ...openSnapshot(w), v: version };
  ledger.TERMS = { ...termsSnapshot(w), v: version };
  ledger.REWARD = { ...rewardSnapshot(w), v: version };
  ledger.STOCK = { ...stockSnapshot(w), v: version };
  /* the forecast and the weeks kept of it, as tools/ledger.mjs writes them (Fable's review, L1) */
  ledger.FORECAST = { ...forecastSnapshot(w), v: version };
  ledger.FORECAST_LOG = { weeks: forecastKept(resolve(REPO, "ledger", "forecast-log.json")) };
  return { dom, w, read, ledger, meta, missing, version, stamped: meta.LAST_UPDATED || null,
    src: readFileSync(masterPath, "utf8") };
}
