/* stmt/signins.js: WHAT IS SPENT ONCE, AND EACH WRONG TRY, DECIDED ONE AT A TIME (27 Dec 2026, his "make one-time codes and links work strictly once").
 *
 * KV has no lock and its copies lag, so a link, a code or a passkey's challenge used twice at the very same instant let both in, and a hundred wrong
 * tries sent at once each read the count as it stood. A Durable Object answers one request at a time, off storage no other request can be half-way
 * through, so the question is asked of one: SignIns, bound as SIGNINS. It holds that a thing was spent, and how many tries were wrong, and nothing that
 * opens an account: the record itself stays in KV under its hash, as before, and KV's own copy is still deleted once the thing is spent.
 *
 * IF IT CANNOT BE REACHED, NOBODY IS LET IN. A way in that spends or counts answers 503 and the page says to try again in a minute (`signinOff`), with
 * nothing spent and nothing counted. A phone that is kept signed in spends nothing and counts nothing, so it opens without this at all.
 *
 * MANY OBJECTS, EACH FOR A SHARE. A name asked for the first time is looked up round the world, some hundreds of milliseconds, so there is not one for
 * each link or each address: what is spent goes to one of 16 by its hash, and tries to one of 32 by the address they come from, so a flood of tries
 * from one address can only slow a thirty-second part of the rest. The site-wide count of code misses is one object. Made near the customers (apac-se).
 *
 * The asking is stmt/once.js, apart, since the order book's copy in the Desk (src/ob/) reaches stmt/signin.js, and nothing there signs anybody in or may
 * set an alarm. NO IMPORT; the suite holds every file under stmt/ to its siblings.
 */

const MIN = 60 * 1000;
/** how long a page may ask again for what it spent itself, its answer lost on the way (stmt/signin.js, S3 3.3) */
export const AGAIN_MS = 2 * MIN;
/** a wrong try is forgotten a quarter of an hour after the last one, as it was in KV */
export const TRY_MS = 15 * MIN;
/** a try under way, held against the limit until it is settled; one never settled in a minute (the caller hung up) is a wrong try, so hanging up costs it one */
export const HOLD_MS = MIN;
/** how long a spent thing is remembered: longer than KV can still hold its record. A link lives three days, a code or a challenge fifteen minutes at most */
const KEEP_MS = (id) => (id.startsWith("ot:") ? 4 * 24 * 60 : 60) * MIN;
const SWEEP_MS = TRY_MS + MIN;
/* the mark of a request that gave up, among the tries under way */
const GONE = "-";

export class SignIns {
  constructor(state) {
    this.state = state;
    const sql = this.sql = state.storage.sql;
    sql.exec("CREATE TABLE IF NOT EXISTS spent (id TEXT PRIMARY KEY, req TEXT NOT NULL, page TEXT, at INTEGER NOT NULL, until INTEGER NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS tries (id TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)");
    sql.exec("CREATE TABLE IF NOT EXISTS held (req TEXT NOT NULL, id TEXT NOT NULL, until INTEGER NOT NULL, PRIMARY KEY (req, id))");
  }

  async fetch(request) {
    const op = new URL(request.url).pathname.slice(1), a = await request.json(), run = { take: this.take, untake: this.untake, hold: this.hold, settle: this.settle }[op];
    if (!run) return new Response("no such operation", { status: 404 });
    /* from here to the answer nothing waits, so no other request is ever between a read and its write; the platform holds the answer until it is stored */
    const out = this.state.storage.transactionSync(() => run.call(this, a, Date.now()));
    const next = await this.state.storage.getAlarm();
    if (next == null || next > Date.now() + SWEEP_MS) await this.state.storage.setAlarm(Date.now() + SWEEP_MS);
    return Response.json(out);
  }

  /** The first to ask for `id` gets it. The same request asking again (its answer was lost) gets it again, and so does the page that spent it, by its
   *  own nonce, for two minutes. Everybody else is refused, and so is a request that has since given up (untake). */
  take({ id, req, page = null }, now) {
    if (this.sql.exec("SELECT 1 FROM held WHERE req = ? AND id = ?", req, GONE).toArray().length) return { ok: false };
    const was = this.sql.exec("SELECT req, page, at FROM spent WHERE id = ?", id).toArray()[0];
    if (was && was.req !== req && !!page && was.page === page && now - was.at < AGAIN_MS) { this.sql.exec("UPDATE spent SET req = ? WHERE id = ?", req, id); return { ok: true }; }
    if (was) return { ok: was.req === req };
    this.sql.exec("INSERT INTO spent (id, req, page, at, until) VALUES (?, ?, ?, ?, ?)", id, req, page, now, now + KEEP_MS(id));
    return { ok: true };
  }

  /** A request that never heard its answer has told its customer to try again, so what it took is given back: nobody was let in on it. Only while it is
   *  still that request's (a page that asked again took it over), and whether this comes before the taking or after. */
  untake({ id, req }, now) {
    this.sql.exec("DELETE FROM spent WHERE id = ? AND req = ?", id, req);
    this.sql.exec("INSERT INTO held (req, id, until) VALUES (?, ?, ?) ON CONFLICT (req, id) DO NOTHING", req, GONE, now + HOLD_MS);
    return {};
  }

  /** The wrong tries against `id`, those that were never settled in their minute made wrong first */
  countOf(id, now) {
    const late = this.sql.exec("SELECT COUNT(*) AS n, MAX(until) AS t FROM held WHERE id = ? AND until <= ?", id, now).toArray()[0];
    if (late.n) { this.sql.exec("DELETE FROM held WHERE id = ? AND until <= ?", id, now); this.add(id, late.n, late.t); }
    const t = this.sql.exec("SELECT n FROM tries WHERE id = ? AND until > ?", id, now).toArray()[0];
    return t ? t.n : 0;
  }
  add(id, n, now) {
    this.sql.exec("INSERT INTO tries (id, n, until) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET n = CASE WHEN until > ? THEN n + excluded.n ELSE excluded.n END, until = MAX(until, excluded.until)", id, n, now + TRY_MS, now);
  }
  /** A try counts AGAINST THE LIMIT BEFORE it is known to be wrong, so many at once can never pass it. Each id answers for itself: held where the wrong
   *  tries and the ones under way are fewer than `max`, else refused and not held. */
  hold({ req, ids }, now) {
    if (this.sql.exec("SELECT 1 FROM held WHERE req = ? AND id = ?", req, GONE).toArray().length) return { ids: ids.map(() => ({ ok: false, n: 0 })) };
    return { ids: ids.map(({ id, max }) => {
      const n = this.countOf(id, now), going = this.sql.exec("SELECT COUNT(*) AS n FROM held WHERE id = ? AND until > ? AND req <> ?", id, now, req).toArray()[0].n;
      const ok = n + going < max;
      if (ok) this.sql.exec("INSERT INTO held (req, id, until) VALUES (?, ?, ?) ON CONFLICT (req, id) DO UPDATE SET until = excluded.until", req, id, now + HOLD_MS);
      return { ok, n };
    }) };
  }
  /** The try answered: `miss` counted (once, whichever times it is said), `forget` begun again from nothing, and whatever else it held let go. `gone` is a
   *  request that never heard whether it was held and has told its customer to try again: it holds nothing, whether this comes before the holding or after. */
  settle({ req, miss = [], forget = [], gone = false }, now) {
    const n = {};
    for (const id of miss) {
      const mine = this.sql.exec("SELECT 1 FROM held WHERE req = ? AND id = ? AND until > ?", req, id, now).toArray().length;
      if (mine) this.add(id, 1, now);
      n[id] = this.countOf(id, now);
    }
    for (const id of forget) this.sql.exec("DELETE FROM tries WHERE id = ?", id);
    this.sql.exec("DELETE FROM held WHERE req = ?", req);
    if (gone) this.sql.exec("INSERT INTO held (req, id, until) VALUES (?, ?, ?)", req, GONE, now + HOLD_MS);
    return { n };
  }

  /** What has lapsed is dropped, an address among it, and the next sweep set only while there is something left to drop */
  async alarm() {
    const now = Date.now();
    this.sql.exec("DELETE FROM spent WHERE until <= ?", now);
    this.sql.exec("DELETE FROM tries WHERE until <= ?", now);
    this.sql.exec("DELETE FROM held WHERE until <= ?", now - TRY_MS);
    const next = this.sql.exec("SELECT MIN(until) AS t FROM (SELECT until FROM spent UNION ALL SELECT until FROM tries UNION ALL SELECT until + ? FROM held)", TRY_MS).toArray()[0];
    if (next && next.t != null) await this.state.storage.setAlarm(Math.max(now + MIN, next.t + 1000));
  }
}
