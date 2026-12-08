/* tools/worker-http.mjs: the calls the laptop and the chain make to the Desk Worker's keyed routes, written once.
 *
 * Seven tools built CI's Access service token by hand (book-source, book-readcheck, book-load, book-export, book-pitr, flip-gate and
 * stmt-publish, which sends only the token), and six of them also sent the Book's key. Five wrote the same retry (book-source,
 * book-readcheck, roster-export, book-load, book-export): a network fault or a 5xx is tried again after `wait` ms, a 4xx is the
 * route's answer and is not. They keep their own answers' shapes; what is shared is the headers and the loop. */

/** CI's Access service token for a call, both halves or nothing */
export const serviceToken = (env) => env.CF_ACCESS_CLIENT_ID && env.CF_ACCESS_CLIENT_SECRET
  ? { "CF-Access-Client-Id": env.CF_ACCESS_CLIENT_ID, "CF-Access-Client-Secret": env.CF_ACCESS_CLIENT_SECRET } : {};

/** the Book's key and the service token: the two locks of a Book route from CI */
export const bookKeyHeaders = (env) => ({ "X-Book-Key": String(env.SALT_BOOK_KEY || ""), ...serviceToken(env) });

/** One call, tried up to `tries` times. Answers {status, json, error}: the last attempt's HTTP status and its body (`{}` when it was not JSON),
    or status 0 and the fault's words when the last attempt did not get an answer. A status under 500 ends it at once. */
export async function fetchRetry(url, init, { tries = 3, wait = 2000, fetchImpl = fetch } = {}) {
  let last = { status: 0, json: null, error: "" };
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetchImpl(url, init);
      const json = await r.json().catch(() => ({}));
      last = { status: r.status, json, error: "" };
      if (r.status < 500) return last;
    } catch (e) { last = { status: 0, json: null, error: String((e && e.message) || e) }; }
    if (i < tries) await new Promise((res) => setTimeout(res, wait));
  }
  return last;
}

/** what a refused call says: the status and the route's own error (200 characters), or the network fault's words */
export const faultText = (r) => r.status ? "HTTP " + r.status + " " + String((r.json && r.json.error) || "").slice(0, 200) : r.error;
