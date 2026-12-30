/* stmt/place.js: A PLACE FOR HIS COLLECTION POINTS, FOUND FOR SALT ADMIN, AND NOTHING KEPT.
 *
 * Two roads, both behind /all's two locks and both answering a read only:
 *
 * 1. mapsOpen: a short or point-less Maps link opened on its own maker's server for the point it leads to. Google's
 *    maps.app.goo.gl and goo.gl/maps links are followed by redirect, "manual", one hop at a time; Apple's maps.apple/p
 *    links likewise; an Apple place page with a place id and no coordinate is read for its place:location meta tags. Only those hosts are ever fetched: any other host, scheme, port or a credential is
 *    refused before a fetch is made, and every hop is checked again, so this is never a door to anywhere else. The answer
 *    is a full link the page reads as it reads any link (makerGeo.link).
 *    A Google page that names a place and carries no figures (a dropped pin's plus code, a place's ftid or cid) is asked of
 *    Google's own embed page, one fetch more, at an address built here from the code or the id alone; the point it answers
 *    rides back on the link as ll. With no answer the link goes back as it came, and the page reads what it can.
 * 2. placeSearch: the words he types, sent to Photon (photon.komoot.io, OpenStreetMap's search built for search as you
 *    type), held to Malaysia and Singapore, five places back, each a name, where it is and its
 *    point. Only the words travel: no code, name, order or account.
 *
 * Nothing is stored and nothing is logged: the words and the link ride in the body. What Salt Admin's
 * search found is held in this isolate's memory for ten minutes, and where Photon fails the words go to Geoapify once
 * (below, placeSearch), never to a store. Pure but for that memory, the fetch passed in, so the
 * suite drives both with no network. Imports nothing (nothing under stmt/ imports from src/, tools/ or a node builtin). */

const MAX_HOPS = 3, PAGE_BYTES = 400000, TIMEOUT = 8000;
const AGENT = "SaltPlaces/1 (place search and map links; contact through the site's owner)";

/* the link he pastes is held to 400 characters, a hop's Location to 2,000. Google's answer for a short link
   carries the whole address and its tracking words, 395 characters for a Kuala Lumpur apartment block from this laptop,
   so a longer name, or the words Google adds for a Worker, ran past 400 and every such link was refused. */
const LINK_MAX = 400, HOP_MAX = 2000;
function clean(s, max = LINK_MAX) {
  if (typeof s !== "string" || s.length > max) return null;
  let u;
  try { u = new URL(s.trim()); } catch (e) { return null; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  return u;
}
/* which maker a link is, or null: only these are opened */
export function mapsKind(u) {
  const h = u.hostname.toLowerCase();
  if (h === "maps.app.goo.gl" && /^\/[A-Za-z0-9_-]{1,64}$/.test(u.pathname)) return "google";
  if (h === "goo.gl" && /^\/maps\/[A-Za-z0-9_-]{1,64}$/.test(u.pathname)) return "google";
  if (h === "maps.apple" && /^\/p\/[A-Za-z0-9._~-]{1,80}$/.test(u.pathname)) return "apple";
  if (h === "maps.apple.com") return "apple-page";
  return null;
}
const pairIn = (s) => { const m = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(String(s || "")); return m ? [+m[1], +m[2]] : null; };
const okPoint = (p) => !!p && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180 && (p[0] || p[1]);
/* a Google maps page, or an Apple page carrying its point, is where a hop ends */
const GOOGLE = /^(www\.|maps\.)?google\.(com|com?\.[a-z]{2}|[a-z]{2})$/;
function landed(u) {
  const h = u.hostname.toLowerCase();
  if (GOOGLE.test(h)) return true;
  /* a Waze link carrying its point is a landing too, as the Desk's
     one-hop follower took it; it is never fetched, only answered */
  if (/(^|\.)waze\.com$/.test(h) && okPoint(pairIn(u.searchParams.get("ll")))) return true;
  return h === "maps.apple.com" && ["coordinate", "ll", "sll"].some((k) => okPoint(pairIn(u.searchParams.get(k))));
}
/* WHAT A GOOGLE PAGE WITH NO FIGURES IS ASKED BY: a short plus code with its town, a cid or a feature id, as the embed page takes each;
   null where the page carries figures already, or names nothing that is one place alone (words by themselves may be several) */
const PLUS_SHORT = /^\s*([23456789CFGHJMPQRVWX]{4,6}\+[23456789CFGHJMPQRVWX]{2,3})[\s,]+\S/i;
/* a route is read by where it ends and never by its map (mapsLink), so its point rides back as its destination */
const isRoute = (u) => u.searchParams.has("saddr") || u.searchParams.has("daddr");
export function googleAsks(u) {
  const h = u.hostname.toLowerCase(), get = (k) => u.searchParams.get(k);
  if (!GOOGLE.test(h) || !(h.startsWith("maps.") || /^\/maps(\/|$)/.test(u.pathname)) || /^\/maps\/(dir|embed)(\/|$)/.test(u.pathname)) return null;
  let path = u.pathname; try { path = decodeURIComponent(path.replace(/\+/g, " ")); } catch (e) { /* read as it is */ }
  const segs = path.split("/"), named = ["q", "query", "destination", "daddr"].map(get).concat(segs.filter((x, i) => segs[i - 1] === "place" || segs[i - 1] === "search"));
  if (/!3d-?\d/.test(path + u.search) || named.concat(isRoute(u) ? [] : [get("ll"), get("center")]).some((x) => okPoint(pairIn(x)))) return null;
  const words = named.find((x) => PLUS_SHORT.test(x || ""));
  if (words) return { pb: "!1m2!2m1!1s" + encodeURIComponent(Array.from(words.replace(/[!*\s]+/g, " ").trim()).slice(0, 160).join("").replace(/\p{Cs}/gu, "")), code: PLUS_SHORT.exec(words)[1].toUpperCase() };
  /* a close view stands for a place, never for a code, whose cell may be anywhere in it; a wide one stands for nothing, so the place's own id is asked */
  if (/\/@-?\d[^/]*,(1[7-9]|2\d)(\.\d+)?z/.test(path)) return null;
  const cid = /^[0-9]{1,20}$/.exec(get("cid") || ""), id = /^(0x[0-9a-f]{1,16}:0x[0-9a-f]{1,16})$/i.exec(get("ftid") || "") || /!1s(0x[0-9a-f]{1,16}:0x[0-9a-f]{1,16})/i.exec(path + u.search);
  if (id && !/^0x0+:/i.test(id[1])) return { pb: "!1m3!3m2!1m1!1s" + id[1] };
  return cid ? { pb: "!1m3!3m2!1m1!4s" + cid[0] } : null;
}
/* the link with the point Google's embed page gives for it, or as it came. A code's answer must be headed by that very code.
   NEAR, NOT THERE: a listed place's answer carries its own number after the point and a house's is headed by its number; a town, a postcode, a street or
   a neighbourhood has neither, and its one point is a centre and no door, so it goes out as near (some 50 places read, 30 Dec 2026). A postcode may stand
   at the head alone ("43000, Selangor"), so a house's number is four figures at most */
const ASK_MS = 5000, HOUSE = /^\s*(?:(?:no|lot)\.?\s*)?\d{1,4}[a-z]?(?:[-/]\d{1,4}[a-z]?)*\s*,/i;
async function pointed(fetchFn, u) {
  const ask = googleAsks(u);
  if (!ask) return { location: u.href };
  try {
    const res = await fetchFn("https://www.google.com/maps/embed?pb=" + ask.pb, { method: "GET", redirect: "manual", headers: { "user-agent": AGENT }, signal: AbortSignal.timeout(ASK_MS) });
    if (res.status !== 200) { if (res.body) await res.body.cancel(); return { location: u.href }; }
    const m = /\["0x[0-9a-f]+:0x[0-9a-f]+","((?:[^"\\]|\\.)*)",\[(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\](,"\d+")?/.exec((await res.text()).slice(0, PAGE_BYTES));
    if (!m || !okPoint([+m[2], +m[3]]) || (ask.code && !m[1].toUpperCase().startsWith(ask.code))) return { location: u.href };
    const to = new URL(u.href); to.searchParams.set(isRoute(u) ? "destination" : "ll", m[2] + "," + m[3]); to.searchParams.delete("z");
    return { location: to.href, ...(ask.code || m[4] || HOUSE.test(m[1]) ? {} : { near: true }) };
  } catch (e) { return { location: u.href }; }
}
async function hop(fetchFn, u) {
  const res = await fetchFn(u.href, { method: "GET", redirect: "manual", headers: { "user-agent": AGENT }, signal: AbortSignal.timeout(TIMEOUT) });
  return res;
}
/* an Apple place page's point, from its place:location meta tags, and its name from og:title */
async function applePage(fetchFn, u) {
  const res = await hop(fetchFn, u);
  if (res.status >= 300 && res.status < 400) { try { if (res.body) await res.body.cancel(); } catch (e) { /* nothing to free */ } return { next: res.headers.get("location") }; }
  if (res.status !== 200) { try { if (res.body) await res.body.cancel(); } catch (e) { /* nothing to free */ } return {}; }
  const text = (await res.text()).slice(0, PAGE_BYTES);
  const meta = (p) => { const m = new RegExp('<meta[^>]+property="' + p + '"[^>]+content="([^"]{1,200})"').exec(text); return m ? m[1] : null; };
  const lat = Number(meta("place:location:latitude")), lng = Number(meta("place:location:longitude"));
  if (!okPoint([lat, lng])) return {};
  const title = (meta("og:title") || "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').slice(0, 120);
  return { location: "https://maps.apple.com/?ll=" + lat + "," + lng + (title ? "&q=" + encodeURIComponent(title) : "") };
}
export async function mapsOpen(url, fetchFn) {
  let u = clean(url, HOP_MAX);
  if (!u || !(mapsKind(u) ? url.length <= LINK_MAX : googleAsks(u))) return { ok: false, status: 400, error: "Only a Google Maps or Apple Maps link is opened here." };
  try {
    for (let i = 0; i <= MAX_HOPS; i++) {
      if (landed(u)) return { ok: true, ...await pointed(fetchFn, u) };
      const kind = mapsKind(u);
      if (!kind) break;
      let next = null;
      if (kind === "apple-page") {
        const got = await applePage(fetchFn, u);
        if (got.location) return { ok: true, location: got.location };
        next = got.next;
      } else {
        const res = await hop(fetchFn, u);
        try { if (res.body) await res.body.cancel(); } catch (e) { /* nothing to free */ }
        next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      }
      if (!next) break;
      let to; try { to = new URL(next, u); } catch (e) { break; }
      if (to.protocol === "http:") to.protocol = "https:";
      const kept = clean(to.href, HOP_MAX);
      if (!kept || !(landed(kept) || mapsKind(kept))) break;
      u = kept;
    }
  } catch (e) { return { ok: false, status: 502, error: "The link did not answer." }; }
  return { ok: false, status: 502, error: "The link did not lead to a point." };
}

/* PHOTON: Malaysia and Singapore, nearest Kuala Lumpur first, five places */
const BBOX = "99.6,0.8,119.3,7.4";
export function searchWords(q) {
  if (typeof q !== "string") return null;
  const w = q.replace(/\s+/g, " ").trim();
  if (w.length < 3 || w.length > 80 || /^https?:/i.test(w) || pairIn(w)) return null;
  return w;
}
/* PHOTON'S PUBLIC SERVER PROMISES NOTHING. Its README
   calls it a demo server for very occasional searches, with no guarantee it is up, and from this Worker it turned 24 of 44 searches away in
   a measured week, mostly in runs of twenty to thirty seconds, each refusal back in under 200 ms. So:
   - a refusal that may pass (no answer, a 408, 429 or 5xx, words that are not JSON) is tried up to three times, 300 ms and then 900 ms
     apart (longer where Photon's Retry-After asks, up to 2 s), the whole round held to 6 s; the first try may take all of it, so a slow
     Photon that still answers is waited for, and a try cut for time is not tried again and rests nothing;
   - a round turned away (a 403 too, never tried again: from a demo server it is a block, not a blip) RESTS Photon for 12 s, or its
     Retry-After up to a minute, and a search meanwhile does not ask it; the answer then says how long the rest has left (`after`, ms), so
     Salt Admin asks again once it is over;
   - where Photon fails or rests and the route gives a Geoapify key (the words go to Geoapify only when Photon
     fails), the same words are asked of Geoapify's autocomplete once, held to Malaysia and Singapore, 3 s; its places say `from:
     "geoapify"`, so the page credits it as its free plan asks;
   - a route that asks it (`keep`: Salt Admin's, never a customer's) has the places found (never none) held for ten minutes, 200 searches at most, so the
     same words typed again ask nothing. The memory is this Worker isolate's own: nothing is written to a store or a log, an answer past
     ten minutes is let go at the next search, and the rest goes when the isolate does. */
const ROUND_MS = 6000, TRIES = 3, WAITS = [300, 900], AFTER_MAX = 2000, MIN_TRY = 1000, REST_MS = 12000, REST_MAX = 60000;
const GEO_MS = 3000, HELD_MS = 600000, HELD_MAX = 200;
const searching = { held: new Map(), restUntil: 0 };
/* for the suite: forget what is held and stop resting, as a fresh isolate would; and how many searches are held */
export function placeSearchForget() { searching.held.clear(); searching.restUntil = 0; }
export function placeSearchHeld() { return searching.held.size; }
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const timeUp = (e) => !!e && e.name === "TimeoutError";
/* one ask: its JSON, or what kind of refusal: busy (may pass), slow (cut for time) or refused (a 4xx that will not pass) */
async function askOnce(url, fetchFn, signal) {
  let res;
  try { res = await fetchFn(url, { method: "GET", headers: { "user-agent": AGENT, accept: "application/json" }, signal }); }
  catch (e) { return { fail: timeUp(e) ? "slow" : "busy" }; }
  if (res.status !== 200) {
    try { if (res.body) await res.body.cancel(); } catch (e) { /* nothing to free */ }
    const s = String(res.headers.get("retry-after") || "").trim(), after = /^[0-9]{1,5}$/.test(s) ? +s * 1000 : null;
    const busy = res.status === 403 || res.status === 408 || res.status === 429 || res.status >= 500;
    return { fail: busy ? "busy" : "refused", block: res.status === 403, after };
  }
  try { return { data: await res.json() }; } catch (e) { return { fail: timeUp(e) ? "slow" : "busy" }; }
}
/* the places of a GeoJSON answer, Photon's or Geoapify's: a name, where it is and its point, one road in pieces one choice, five at most */
function placesOf(data) {
  const seen = new Set(), places = [];
  for (const f of (data && Array.isArray(data.features) ? data.features : [])) {
    const c = f && f.geometry && f.geometry.coordinates, p = (f && f.properties) || {};
    if (!Array.isArray(c) || !okPoint([c[1], c[0]])) continue;
    const road = [p.housenumber, p.street].filter(Boolean).join(" ");
    const name = String(p.name || road || "").slice(0, 80);
    if (!name) continue;
    const where = [p.name && road ? road : null, p.district || p.locality || p.suburb, p.city, p.state].filter((x, i, a) => x && x !== name && a.indexOf(x) === i).slice(0, 3).join(", ").slice(0, 120);
    const lat = Math.round(c[1] * 1e5) / 1e5, lng = Math.round(c[0] * 1e5) / 1e5, key = name + "|" + where;   /* one road in pieces is one choice */
    if (seen.has(key)) continue;
    seen.add(key); places.push({ name, where, lat, lng });
    if (places.length === 5) break;
  }
  return places;
}
const GEO_KEY = /^[A-Za-z0-9]{16,64}$/;
export async function placeSearch(q, fetchFn, o = {}) {
  const w = searchWords(q);
  if (!w) return { ok: false, status: 400, error: "Type three letters or more of a place." };
  const now = o.now || Date.now, wait = o.pause || pause, cut = o.cut || ((ms) => AbortSignal.timeout(ms)), said = w.toLowerCase();
  if (o.keep) {
    for (const [k, v] of searching.held) { if (now() - v.at < HELD_MS) break; searching.held.delete(k); }
    const kept = searching.held.get(said);
    if (kept) return { ok: true, places: kept.places.map((p) => ({ ...p })), ...(kept.from ? { from: kept.from } : {}) };
  }
  let got = null, found = null, from = null;
  if (now() >= searching.restUntil) {
    const url = "https://photon.komoot.io/api/?q=" + encodeURIComponent(w) + "&limit=8&lang=en&lat=3.139&lon=101.687&bbox=" + BBOX;
    const began = now();
    for (let i = 0; i < TRIES; i++) {
      got = await askOnce(url, fetchFn, cut(ROUND_MS - (now() - began)));
      if (got.data) { found = placesOf(got.data); break; }
      if (got.fail !== "busy" || got.block || i === TRIES - 1 || (got.after != null && got.after > AFTER_MAX)) break;
      const ms = Math.max(WAITS[i], got.after || 0);
      if (now() - began + ms + MIN_TRY > ROUND_MS) break;
      await wait(ms);
      if (now() < searching.restUntil) break;
    }
    if (!found && got && got.fail === "busy") searching.restUntil = Math.max(searching.restUntil, now() + Math.min(REST_MAX, Math.max(REST_MS, got.after || 0)));
  }
  if (!found && typeof o.key === "string" && GEO_KEY.test(o.key)) {
    const g = await askOnce("https://api.geoapify.com/v1/geocode/autocomplete?text=" + encodeURIComponent(w)
      + "&lang=en&limit=8&filter=countrycode:my,sg&bias=proximity:101.687,3.139&apiKey=" + o.key, fetchFn, cut(GEO_MS));
    if (g.data) { found = placesOf(g.data); from = "geoapify"; }
  }
  if (found) {
    /* nothing found is not held: Geoapify may answer none while Photon rests, and Photon may know the words a moment later */
    if (o.keep && found.length) {
      searching.held.set(said, { at: now(), places: found.map((p) => ({ ...p })), ...(from ? { from } : {}) });
      if (searching.held.size > HELD_MAX) searching.held.delete(searching.held.keys().next().value);
    }
    return { ok: true, places: found, ...(from ? { from } : {}) };
  }
  if (now() < searching.restUntil) return { ok: false, status: 503, error: "The place search is busy for a moment.", after: searching.restUntil - now() };
  if (got && got.fail === "refused") return { ok: false, status: 400, error: "The place search refused those words." };
  return { ok: false, status: 502, error: "The place search did not answer." };
}
