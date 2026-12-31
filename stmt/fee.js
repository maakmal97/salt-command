/* stmt/fee.js: WHAT A DELIVERY COSTS, ONE COPY (his words of 29 Dec 2026: the quoted price and the delivery charge, 2 a km from where he is, 1.5
 * times that at peak hours, charged one way; peak is Monday to Friday, 07:00 to 10:00 and 17:00 to 20:00 in Kuala Lumpur).
 *
 * Salt Admin's Charge by distance works the figure with it on the Agree step (stmt/owner.js), and the words a customer reads before they order
 * (stmt/words.js, deliv) say the same figures, which the suite holds to these. The charge stays his: he may change it before he agrees.
 * An order for a window is at peak if any part of the window is; one wanted as soon as it can come goes by the moment he agrees it.
 *
 * The functions are ES5 and call nothing but each other: Salt Admin's page carries their source as it is, as it does the one distance (stmt/geo.js),
 * so no backslash, backtick, arrow function, let or const in them. */

/** days: 1 is Monday; spans: from and to, in hours of the Kuala Lumpur day */
export const FEE = { perKm: 2, peak: 1.5, days: [1, 2, 3, 4, 5], spans: [[7, 10], [17, 20]], roundTo: 0.5 };

/** Whether any part of from..to (moments in ms, the same twice for one moment) is at peak. */
export function feePeak(from, to, F) {
  var H = 3600000, D = 24 * H, a = from + 8 * H, b = to + 8 * H;
  for (var n = Math.floor(a / D); n * D <= b; n++) {
    if (F.days.indexOf((n + 4) % 7) < 0) continue;   /* day nought, 1 Jan 1970, was a Thursday */
    for (var i = 0; i < F.spans.length; i++) {
      var lo = n * D + F.spans[i][0] * H, hi = n * D + F.spans[i][1] * H;
      if (a < hi && (b > lo || a === b && a >= lo)) return true;
    }
  }
  return false;
}

/** Whether a delivery is at peak: by its window (stmt/window.js: the slot, and the span inside the Counter's hours where it is known), else by `now`. */
export function feePeakFor(slot, span, now, F) {
  var m = /^([0-9]{4}-[0-9]{2}-[0-9]{2})T([0-9]{2})$/.exec(String(slot || "")), H = 3600000;
  if (!m) return feePeak(now, now, F);
  var day = Date.parse(m[1] + "T00:00:00Z") - 8 * H, s = /^([0-9]{2}):([0-9]{2})-([0-9]{2}):([0-9]{2})$/.exec(String(span || ""));
  if (s) return feePeak(day + (+s[1]) * H + (+s[2]) * 60000, day + (+s[3]) * H + (+s[4]) * 60000, F);
  return feePeak(day + (+m[2]) * H, day + (+m[2] + 1) * H, F);
}

/** What a km comes to, and the charge for so many, to the nearest step. */
export function feeRate(peak, F) { return F.perKm * (peak ? F.peak : 1); }
export function feeOf(km, peak, F) { return Math.round(Math.round(km * feeRate(peak, F) / F.roundTo) * F.roundTo * 100) / 100; }
