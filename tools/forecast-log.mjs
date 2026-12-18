/* tools/forecast-log.mjs: WAVE 1 ITEM 5, EACH WEEK'S FORECAST KEPT (his pick of 17 Dec 2026, "All of Wave 1"; the plan "Desk data, Wave 1").
 * ledger/forecast-log.json holds, one week a line, what the Desk forecast for each book on the first day's export of each Kuala Lumpur week
 * (Monday to Sunday): {week, on, rev, books: {<book>: {d7, use7, d14, use14, d28, use28, base, coverDays, free, lead}}}. `week` is the
 * Monday, `on` the day it was measured (a Monday export that failed is kept by Tuesday's, `on` a day later). A dated record: an entry is
 * never rewritten, and a week already held is never kept twice. MEASURE_ENGINE.forecastScore scores it against the units then ordered.
 * The ledger's extract carries the last FORECAST_KEPT weeks as the derived document FORECAST_LOG, so the Desk Worker reads them.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

export const FORECAST_KEPT = 26;
const isDay = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d + "T00:00:00Z"));
/** the Monday of a day */
export function mondayOf(day) {
  const ms = Date.parse(day + "T00:00:00Z"), wd = (new Date(ms).getUTCDay() + 6) % 7;
  return new Date(ms - wd * 86400000).toISOString().slice(0, 10);
}
/** every kept week in the file, oldest first; a file absent or unreadable is none */
export function forecastRead(file) {
  if (!existsSync(file)) return [];
  try { const a = JSON.parse(readFileSync(file, "utf8")); return Array.isArray(a) ? a.filter((e) => e && isDay(e.week) && isDay(e.on) && e.books && typeof e.books === "object") : []; }
  catch (e) { return []; }
}
/** the last FORECAST_KEPT weeks, for the extract's FORECAST_LOG */
export function forecastKept(file) { return forecastRead(file).slice(-FORECAST_KEPT); }
/** one row a line, as writeBookFile writes the book */
export function renderLog(list) { return list.length ? "[\n" + list.map((e) => JSON.stringify(e)).join(",\n") + "\n]\n" : "[]\n"; }
/** Keep this week's forecast once. `forecast` is the extract's FORECAST ({today, books}), `day` the export's Kuala Lumpur day. Answers
 *  {kept: true, week} when it wrote a line, {kept: false, why} when the week is held already or there is nothing to keep. Throws only on a write. */
export function forecastLog(file, forecast, day, rev) {
  if (!isDay(day)) return { kept: false, why: "no day" };
  if (!forecast || typeof forecast !== "object" || forecast.today !== day || !forecast.books || typeof forecast.books !== "object") return { kept: false, why: "no forecast for " + day };
  const books = {};
  for (const [p, b] of Object.entries(forecast.books)) if (b && typeof b === "object" && Number.isFinite(+b.use7)) books[p] = b;
  if (!Object.keys(books).length) return { kept: false, why: "no book forecast" };
  /* a file that will not read, or holds a line of another shape, is left as it is: never rewritten from what could be read (Fable's review, M2) */
  if (existsSync(file)) {
    let a;
    try { a = JSON.parse(readFileSync(file, "utf8")); } catch (e) { const f = new Error("the log will not read"); f.code = "LOG_UNREADABLE"; throw f; }
    if (!Array.isArray(a) || a.length !== forecastRead(file).length) { const f = new Error("the log holds a line of another shape"); f.code = "LOG_SHAPE"; throw f; }
  }
  const week = mondayOf(day), list = forecastRead(file);
  if (list.some((e) => e.week === week)) return { kept: false, why: "the week of " + week + " is kept already" };
  list.push({ week, on: day, rev: Number.isInteger(rev) ? rev : null, books });
  list.sort((a, b) => (a.week < b.week ? -1 : a.week > b.week ? 1 : 0));
  writeFileSync(file, renderLog(list));
  return { kept: true, week };
}
