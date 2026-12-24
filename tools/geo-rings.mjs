/* tools/geo-rings.mjs: the ring geometry the three geography tools (areafetch, geofetch, placelist) share, written once.
 *
 * A ring is a list of [longitude, latitude] points. Thinning, the point-in-ring test and the size test are the same in every tool; the
 * encoded polyline is the form geo/areas.json stores a ring in (each step from the point before, in 2e-4 degrees, zigzagged and
 * written five bits a character from "?"; a step is a character or two, so 19,000 points cost about 60 KB where coordinates cost 400), and
 * decodeRing in the master reads it back, longitude first. */

/** a ring's coordinates are stored to 2e-4 degrees, about 22 m: finer than a pixel at any zoom the desk draws */
export const Q = 5e3;

/* Douglas-Peucker. Plain perpendicular distance in degrees, which is fine three degrees off the equator where a degree of longitude is
   within 0.2% of a degree of latitude. */
export function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Array(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let far = -1, best = tol;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      const d = len > 0 ? Math.abs(dy * px - dx * py + bx * ay - by * ax) / len : Math.hypot(px - ax, py - ay);
      if (d > best) { best = d; far = i; }
    }
    if (far > 0) { keep[far] = true; stack.push([a, far], [far, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** whether a [longitude, latitude] point is inside one ring (even-odd) */
export function inRing(pt, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** the longer side of a ring's bounding box, in degrees */
export const spanOf = (r) => { const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); };

/** a ring as an encoded polyline */
export function encodeRing(pts) {
  let out = "", px = 0, py = 0;
  const num = (v) => { let s = v < 0 ? ~(v << 1) : v << 1; while (s >= 0x20) { out += String.fromCharCode((0x20 | (s & 0x1f)) + 63); s >>= 5; } out += String.fromCharCode(s + 63); };
  for (const [x, y] of pts) { const qx = Math.round(x * Q), qy = Math.round(y * Q); num(qx - px); num(qy - py); px = qx; py = qy; }
  return out;
}

/** an encoded polyline back into its points */
export function decodeRing(s) {
  const out = []; let i = 0, x = 0, y = 0;
  const num = () => { let r = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < s.length) { x += num(); y += num(); out.push([x / Q, y / Q]); }
  return out;
}

/** a point no district holds takes the nearest whose line passes within this, in degrees: the master's SHORE, one figure */
export const SHORE = 0.012;

/** the district a [longitude, latitude] point stands in, as the master's districtAt reads it; `districts` carry `rings` decoded */
export function districtOf(pt, districts) {
  const holds = districts.find((d) => d.rings.reduce((c, r) => (inRing(pt, r) ? !c : c), false));
  if (holds) return holds;
  let best = null, far = SHORE;
  for (const d of districts) for (const r of d.rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const dx = r[i][0] - r[j][0], dy = r[i][1] - r[j][1], l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((pt[0] - r[j][0]) * dx + (pt[1] - r[j][1]) * dy) / l)) : 0;
    const k = Math.hypot(pt[0] - r[j][0] - t * dx, pt[1] - r[j][1] - t * dy);
    if (k < far) { far = k; best = d; }
  }
  return best;
}
