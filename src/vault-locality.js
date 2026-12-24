import places from "../geo/placelist.json" with { type: "json" };
import areas from "../geo/areas.json" with { type: "json" };
import gazetteer from "../geo/gazetteer.json" with { type: "json" };
import E from "../engine/position.mjs";

const official = new Set([
  ...places.names.map((place) => place.n),
  ...areas.areas.flatMap((area) => [area.short, area.kind ? area.kind + " " + area.short : area.short]),
  ...areas.districts.map((district) => district.name)
].filter(Boolean).map(E.placeKey));
/* the spellings a typed locality is put
   into, in the order the Desk's placeNames reads them; the kind and the name as the Desk's areaName writes them */
const areaName = (a) => (!a.kind || a.short.toLowerCase().indexOf(a.kind + " ") === 0) ? a.short : a.kind.charAt(0).toUpperCase() + a.kind.slice(1) + " " + a.short;
const spellings = [
  ...places.names.map((place) => place.n),
  ...areas.areas.map((area) => area.short), ...areas.areas.map(areaName),
  ...areas.districts.map((district) => district.name)
].filter(Boolean);
const hashes = new Set();
for (const { names } of Object.values(gazetteer.packed))   // a state at a time (all of Malaysia)
  for (let i = 0; i + 11 <= names.length; i += 11) hashes.add(names.slice(i, i + 7).replace(/[g-p]/g, (c) => c.charCodeAt(0) - 103));   // 0 to 9 are written g to p

export async function officialVaultPoint(point, placed) {
  /* a point is filed only with its locality beside it: a bare point is not public */
  if (!Array.isArray(point) || point.length !== 3) return false;
  if (typeof point[2] !== "string" || point[2].length > 60 || !point[2].trim()) return false;
  const key = E.placeKey(point[2]);
  if (official.has(key)) return true;
  /* a locality already filed beside another party's point in PLACED
     is public already (tools/book.mjs publishedLocalities), and Salt Admin offers it on
     its list, so filing it again publishes nothing new. Equal to one, never containing one. */
  for (const g of Object.values(placed && typeof placed === "object" ? placed : {}))
    if (Array.isArray(g) && typeof g[2] === "string" && g[2].trim() && E.placeKey(g[2]) === key) return true;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  const hash = Array.from(new Uint8Array(digest).slice(0, 4), (byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 7);
  return hashes.has(hash);
}

/* THE POINT AS IT IS FILED. A point officialVaultPoint accepted, its locality in the official spelling of the place it
   names, else in one already filed beside another party's point, else its own words tidied (placeCanon): "taman melati",
   " Taman  Melati" and "tmn melati" file alike as "Taman Melati". The place key is unchanged, so the check above still holds. */
export function vaultLocalityPoint(point, placed) {
  const filed = Object.values(placed && typeof placed === "object" ? placed : {})
    .map((g) => Array.isArray(g) && typeof g[2] === "string" ? g[2] : null).filter((w) => w && w.trim());
  return [point[0], point[1], E.placeCanon(point[2], spellings.concat(filed)).slice(0, 60)];
}
