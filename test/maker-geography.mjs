import { webcrypto } from "node:crypto";
import { MAKER_GEO_JS } from "../stmt/maker-geo.js";
import { openMaster } from "../tools/payload.mjs";

export async function run({ ok }) {
  const geo = new Function("crypto", "TextEncoder", "return " + MAKER_GEO_JS)(webcrypto, TextEncoder);
  const { w: desk } = await openMaster();
  try {
    Object.defineProperty(desk, "crypto", { value: webcrypto, configurable: true });
    desk.TextEncoder = TextEncoder;
    geo.configure(JSON.parse(desk.eval("JSON.stringify(PLACED)")));
    const incumbent = JSON.parse(desk.eval("JSON.stringify([...placePicks()])"));
    ok(JSON.stringify([...geo.picks()]) === JSON.stringify(incumbent),
      "Counter official picks match every incumbent locality, label and point including filed localities");
    for (const text of ["Pudu", "Ampang, KL", "Ampang, Selangor", "Unknown invented locality", "Kuching", "Petra Jaya", "Ampangan, Seremban", "Johor Bahru, Johore", "Labuan"]) {
      desk.eval("window.__makerPlace=null;placeFromText(" + JSON.stringify(text)
        + ").then(function(value){window.__makerPlace=value;})");
      for (let tries = 0; tries < 200 && !desk.__makerPlace; tries++)
        await new Promise((resolve) => setTimeout(resolve, 1));
      if (!desk.__makerPlace) throw new Error("Incumbent place lookup did not finish.");
      const expected = JSON.parse(JSON.stringify(desk.__makerPlace));
      ok(JSON.stringify(await geo.find(text)) === JSON.stringify(expected),
        "Counter locality lookup shares the incumbent official/gazetteer result for " + text);
    }
    /* what the list writes is read when it is typed.
       Some of the list came from OpenStreetMap, which the gazetteer is not built from, and some names stand twice in their state */
    const unread = [];
    for (const [label, at] of geo.picks()) { if (at[0] > 7.5) continue;   /* a party filed outside Malaysia is a pick too */ const got = await geo.find(label); if (!got.point) unread.push(label + ": " + got.how); }
    const petra = await geo.find("Petra Jaya"), town = await geo.find("Miri");
    ok(geo.picks().size > 1450 && unread.length === 0 && petra.how === "list" && JSON.stringify(petra.point) === "[1.57,110.35]" && JSON.stringify(town.point) === "[4.39,113.99]",
      "every locality on the list is found when typed as the list writes it, one the gazetteer lacks is found alone, and a district named for its town is the town: "
        + JSON.stringify([geo.picks().size, unread.slice(0, 5), petra, town]));
    /* words after a comma that nobody knows there, and a state's name alone, can find a hamlet of the name or
       the state's own middle. Each is asked about; a state that is one district, and a town named for its state, are still found */
    const outcome = async (text) => { const x = await geo.find(text); return x.point ? x.how + " " + x.point.map((v) => v.toFixed(1)).join() : x.how; };
    const asked = {}, found = {};
    for (const text of ["Ampang, KL", "Bangsar, Selangor", "Zzqx, Penang", "Zzqx, Negeri Sembilan", "Zzqx Sarawak, Malaysia", "Pulau Pinang", "Penang", "Sarawak", "Sabah, Malaysia", "Negeri Sembilan", "Negri Sembilan", "Kampung Baru", "Zzqx, Melaka", "Kajang, KL", "Ayer Hitam, Muar, Johor"]) asked[text] = await outcome(text);
    for (const text of ["Perlis", "Labuan", "Putrajaya", "KL", "Malacca", "Ipoh, Perak", "Skudai, Johor", "Labu, Negri Sembilan", "Bayan Lepas, Pulau Pinang, Malaysia", "Taman Zzqx, Seremban", "Kuala Sepetang", "Kuala Lipis", "Melaka, Malaysia"]) found[text] = await outcome(text);
    ok(Object.values(asked).every((x) => x === "none" || x === "ambiguous") && JSON.stringify(Object.values(found))
      === '["area 6.5,100.3","area 5.3,115.3","area 2.9,101.7","area 3.2,101.7","list 2.2,102.2","list 4.6,101.1","list 1.5,103.7","list 2.8,101.8","list 5.3,100.3","area 2.8,101.9","list 4.8,100.6","list 4.2,102.0","list 2.2,102.2"]',
      "a place nobody knows in the state typed, and a state's own name, are asked about; a town typed alone or with its state is the list's town: " + JSON.stringify({ asked, found }));
    /* two names at one point: the shorter */
    const tie = JSON.parse(desk.eval("JSON.stringify((function(){PLACED['CZ9-AAA']=[3.3,101.62,'Aaaville Lama'];PLACED['CZ9-AAB']=[3.3,101.62,'Aabville'];var one=localityFor(3.3,101.62),t=PLACE_LIST.find(function(x){return x.n==='Miri';}).p;"
      + "PLACED['CZ9-AAC']=[t[0],t[1],'Aac'];var two=localityFor(t[0],t[1]);['CZ9-AAA','CZ9-AAB','CZ9-AAC'].forEach(function(k){delete PLACED[k];});return [one,two];})())"));
    ok(/^Aabville,/.test(tie[0]) && tie[1] === "Miri", "a point two names share reads the shorter, a town its district is called by among them: " + JSON.stringify(tie));
    const fixtures = [
      ["Secret Way https://waze.com/ul?ll=3.123456,101.654321", "waze", 3.123456, 101.654321, "Secret Way"],
      ["https://www.google.com/maps/place/Invented+Road/data=!3d3.234567!4d101.765432", "google", 3.234567, 101.765432, "Invented Road"],
      ["https://waze.com/ul/hw283", "waze", null, null, null],
      ["https://maps.app.goo.gl/AbC123", "short", null, null, null]
    ];
    ok(fixtures.every(([link, src, lat, lng, addr]) => {
      const value = geo.link(link);
      const expected = JSON.parse(desk.eval("JSON.stringify(mapsLink(" + JSON.stringify(link) + "))"));
      return JSON.stringify(value) === JSON.stringify(expected) && (src === "short" ? !!value.short
        : value.src === src && (lat == null ? Number.isFinite(value.lat)
          : value.lat === lat && value.lng === lng && value.addr === addr));
    }) && geo.link("https://evil.test/maps?ll=3,101") === null,
    "Counter reads Maps pins, Waze points/geohashes and short-link shape on-device through the incumbent parser only");
    /* Salt Admin's point and the Desk's
       carry the official spelling of what was typed, else its own words tidied */
    const typed = [[[3.22, 101.72], "taman  MELATI, kl"], [[3.22, 101.72], "Tmn. Melati"], [[3.15, 101.63], "ttdi"], [[3.1, 101.7], " kg quellvale "], [[3.1, 101.7], "tbc"]];
    const filedAs = typed.map(([point, words]) => geo.where(point, words));
    const deskAs = typed.map(([point, words]) => JSON.parse(desk.eval("JSON.stringify(geoWhere(" + JSON.stringify(point) + "," + JSON.stringify(words) + "))")));
    ok(JSON.stringify(filedAs) === JSON.stringify([[3.22, 101.72, "Taman Melati"], [3.22, 101.72, "Taman Melati"], [3.15, 101.63, "TTDI"], [3.1, 101.7, "Kampung Quellvale"], [3.1, 101.7]])
      && JSON.stringify(deskAs) === JSON.stringify(filedAs),
      "a locality typed by hand files in the list's spelling, else tidied, alike on Salt Admin and the Desk: " + JSON.stringify({ filedAs, deskAs }));
  } finally { desk.close(); }
}
