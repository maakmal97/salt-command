import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "stmt", "maker-geo.js");
/* how a place's name is read, and what the names' vault keeps, come from the engine's own module: the Desk's page may carry that module compiled,
   with no text of it to take (docs/engine-port/engine-rs.md) */
const POSITION = resolve(ROOT, "engine", "position.mjs");
export function makerGeoText(master, engine = readFileSync(POSITION, "utf8")) {
  const scripts = [...master.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1]).join("\n");
  const treeOf = (text) => ts.createSourceFile("desk.js", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS), desk = treeOf(scripts), module = treeOf(engine);
  const named = (name, kind, tree) => {
    const hits = [];
    const walk = (node) => {
      if (kind(node) && node.name?.getText(tree) === name) hits.push(node);
      ts.forEachChild(node, walk);
    };
    walk(tree);
    if (hits.length !== 1) throw new Error("Expected one incumbent geography declaration: " + name);
    return hits[0].getText(tree);
  };
  const fn = (name, tree = desk) => named(name, ts.isFunctionDeclaration, tree);
  const constant = (name, tree = desk) => "const " + named(name, ts.isVariableDeclaration, tree) + ";";
  const position = ["PLACE_ABBR", "PLACE_GENERIC", "PLACE_SPELL", "PLACE_LOWER"].map((name) => constant(name, module))
    .concat(["placeKey", "placeBare", "placeCandidates", "placeShape", "placeCanon"].map((name) => fn(name, module))).join("\n");
  const data = ["AREAS", "DISTRICTS", "PLACE_LIST", "GAZ", "PLACE_WORDS", "SHORE", "GAZ_HOME", "STATE_ALIAS", "isState"].map((name) => constant(name)).join("\n");
  const functions = ["decodeRing", "areaShape", "inShape", "districtAt", "areaOf", "placeWords", "placeNames", "placePicks", "localityFor",
    "gazDecode", "gazPoint", "listPlaces", "areaKeys", "sha7", "placeWithin", "placeFromText", "mapsLink", "dmsPoint", "plusPoint", "geohashPoint"].map((name) => fn(name)).join("\n");
  const script = "(function(){\n" + data + "\n"
    + "const POSITION_ENGINE=(function(){\n" + position + "\nreturn {placeKey,placeCandidates,placeCanon};})();\n"
    + "let PLACED={},AREA_SHAPES={},AREA_KEYS=null,GAZ_INDEX=null,LIST_KEYS=null,LIST_READ=null;\n"
    + constant("placeTidy") + "\n" + constant("placeLocality") + "\n" + constant("geoWhere") + "\n" + constant("areaName") + "\n" + constant("gazIndex") + "\n"
    + functions + "\n" + fn("vaultMapMerge", module) + "\n" + fn("vaultRekeyMap", module) + "\n" + constant("TIP_ID", module) + "\n" + fn("vaultPendingOk", module)
    + "\nreturn {configure:function(places){PLACED=places||{};},picks:placePicks,find:placeFromText,where:geoWhere,locality:localityFor,official:function(){return AREAS.map(function(a){return a.short;}).concat(AREAS.map(areaName),DISTRICTS.map(function(d){return d.name;}));},link:mapsLink,merge:vaultMapMerge,rekey:vaultRekeyMap,pendingOk:vaultPendingOk};\n})()";
  return "// GENERATED from the incumbent Desk geography by tools/maker-geosync.mjs; never edit.\n"
    + "export const MAKER_GEO_JS = " + JSON.stringify(script) + ";\n";
}
/* the Desk's link reader alone, for the customer's page, which carries
   no geography; one function, so a link reads alike on the Desk, Salt Admin and the Counter */
const LINK_OUT = resolve(ROOT, "stmt", "place-link.js");
export function placeLinkText(master) {
  const scripts = [...master.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map((match) => match[1]).join("\n");
  const tree = ts.createSourceFile("desk.js", scripts, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const fn = (name) => {
    const hits = [];
    const walk = (node) => { if (ts.isFunctionDeclaration(node) && node.name?.getText(tree) === name) hits.push(node); ts.forEachChild(node, walk); };
    walk(tree);
    if (hits.length !== 1) throw new Error("Expected one incumbent link declaration: " + name);
    return hits[0].getText(tree);
  };
  /* as expressions, so the owner's page, which carries this and Salt Admin's geography, declares no function twice (S3 fix) */
  const expr = (name) => fn(name).replace(new RegExp("^function " + name + "\\("), "var " + name + "=function(") + ";";
  const script = "(function(){\n" + ["mapsLink", "dmsPoint", "plusPoint", "geohashPoint"].map(expr).join("\n") + "\nreturn mapsLink;\n})()";
  return "// GENERATED from the Desk's mapsLink by tools/maker-geosync.mjs; never edit.\n"
    + "export const PLACE_LINK_JS = " + JSON.stringify(script) + ";\n";
}
export function syncMakerGeo(master) {
  writeFileSync(OUT, makerGeoText(master));
  writeFileSync(LINK_OUT, placeLinkText(master));
}
export function checkMakerGeo(master) {
  return readFileSync(OUT, "utf8") === makerGeoText(master) && readFileSync(LINK_OUT, "utf8") === placeLinkText(master);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const master = readFileSync(resolve(ROOT, "master", "salt_command.html"), "utf8");
  if (process.argv.includes("--sync")) syncMakerGeo(master);
  else if (!checkMakerGeo(master)) throw new Error("Counter geography differs from Desk; run maker-geosync --sync.");
}
