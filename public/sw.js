/* Salt Command service worker.
   Caches the app shell so the desk opens with no signal. It never caches the queue
   API: /queue and /vault must always hit the Worker, or a stale ping
   would strand the desk in read-only mode and a cached POST is meaningless. */

/* bumped 08 Sep 2026: /orders and /stmt-users leave the cache. Bumped 28 Sep 2026: the manifest names the desk Salt Desk,
   and the manifest and icons are served cache first below and sit outside the build id, so a phone reads a new one only
   when this name moves: a change to either bumps it in the same version. Bumped 29 Sep 2026 (Step 7): /threads joins the API,
   and a phone's old cache may hold a first answer to it. Bumped 18 Oct 2026: the faces became Newsreader and Geist Mono, and the
   old cache holds the retired files. Bumped 24 Oct 2026: the browser tab's icon, a crystal on a clear ground (icon-tab.png), joins the shell. Bumped 03 Nov 2026: that icon is the gold cube, the
   mark the rail and the home-screen plates draw, in place of the crystal retired at v472. Bumped 17 Dec 2026 (v1612, his pick "Glass"): every icon is the cube on a disc of
   Ambient's glass over Dusk's mesh. */
/* Bumped 17 Dec 2026 (K12, the move to Ambient): the faces leave the shell and the manifest takes Slate's light base. */
/* Bumped 19 Dec 2026: the Names panel reads /desk by a fetch, which the worker this one replaces kept for ever in this cache on
   its first answer; the new name drops any such copy as it starts. */
const CACHE = "salt-shell-v14";

/* "./index.html" is deliberately absent: the host serves "./" and a navigation
   cannot be answered from a redirected response. The manifest starts at "./" too. */
const SHELL = [
  "./",
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-tab.png"
  /* the brand faces left the shell on 17 Dec 2026 (K12): the Desk draws in the device's own face, as Ambient does */
];

/* The desk's own HTTP contract. These are answered by the Worker, never the cache.
   /rev and its manifest are here for the same reason and it is the sharpest case: a
   cached freshness check would report the build it was cached with for ever, so the
   poll would prove the phone current at the exact moment it went stale. */
/* /drafts joins at v302 and it is the sharpest case yet. A cached draft list would show a
   row that has already been approved, and tapping it again would be refused as a 409 with
   no way for the phone to know why; worse, an approved row would keep asking to be approved
   while the one actually waiting stayed invisible. It was left out of this list at first and
   the self-test caught it: a deleted draft was still on screen after a reload. */
/* /orders, /stmt-users and /draft-now join 08 Sep 2026: the desk fetches the first two by GET,
   and the page's own cache:'no-store' never reaches a service worker, whose "everything else"
   branch stored any 200 for ever. The phone's order list froze at first load. */
/* /bulletin joins 26 Sep 2026 for the same reason: his editor read back the notice it first cached. */
/* /slips joins 29 Sep 2026 (F13): a slip is fetched live when he opens it, and never kept on the phone, ciphertext or not. */
/* /book joins 28 Oct 2026 (S5d): the Book's view is fetched live when the revision moves, and a cached first answer would be the book it read for ever. */
/* /threads joins 29 Sep 2026 (Step 7): his Chat reads it every 2 seconds, and a cached first answer would be all it ever read. */
/* /look joins 27 Dec 2026: the theme chosen on another device, which a cached first answer would never show. */
const API = /^\/(queue|vault|menu|qr|rev|rev\.json|drafts|push|orders|stmt-users|draft-now|bulletin|look|slips|pins|threads|book)(\/|$)/;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* The desk as the network serves it, kept as the shell when it is the desk; the refresh still on its way. */
const shellOk = (res) => !!res && res.status === 200 && res.type === "basic" && !res.redirected;
const shellFetch = (req) => fetch(req).then((res) => {
  if (shellOk(res)) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("./", copy)); }
  return res;
});
let inflight = null;
const tellDesks = (msg) => clients.matchAll({ type: "window" })
  .then((list) => { for (const c of list) { try { c.postMessage(msg); } catch (x) { /* the next desk */ } } });

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;                  // POSTs (the queue push) pass straight through
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // never touch third-party requests
  if (API.test(url.pathname)) return;                // the queue API is live, never cached
  /* 19 Dec 2026: the Names panel reads the live desk to look through it for names. That read is a fetch, not a navigation, and the
     "everything else" branch below would keep its first answer for ever, so every later look would read the build it first met. */
  if (req.mode !== "navigate" && /^\/desk(\.html)?$/.test(url.pathname)) return;

  if (req.mode === "navigate") {
    /* ONLY THE ROOT IS THE SHELL (v290). It used to cache EVERY navigation under "./", which
       was harmless while the root was the only page there was, and became a hazard at v290
       when a visit to /desk could overwrite the app as the offline shell. From v387 there is
       one surface again and the desk IS the root, so the two can no longer disagree; the
       check stays narrow because /desk is still a live route to the same page. */
    const isRoot = url.pathname === "/";
    const offline = () => caches.match(isRoot ? "./" : req, { ignoreSearch: true })
      .then((hit) => hit || caches.match("./", { ignoreSearch: true }));
    /* Cache first: the desk is 800 KB on the wire, so an open draws the cached copy and refreshes it behind; the page's
       reload on a new build asks ?fresh=1 (network first), and a redirected refresh (Access sign-in) asks the page to load fresh. */
    if (isRoot && !url.searchParams.has("fresh")) {
      e.respondWith(caches.match("./", { ignoreSearch: true }).then((hit) => {
        const net = shellFetch(req);
        if (!hit) return net.catch(offline);
        inflight = net.catch(() => null);
        e.waitUntil(inflight.then((res) => { if (res && (res.type === "opaqueredirect" || res.redirected)) tellDesks({ salt: "signin" }); }));
        return hit;
      }));
      return;
    }
    const taken = isRoot ? inflight : null;
    if (isRoot) inflight = null;
    e.respondWith(
      Promise.resolve(taken)
        .then((res) => (shellOk(res) ? res : isRoot ? shellFetch(req) : fetch(req)))
        .catch(offline)
    );
    return;
  }

  /* Everything else (icons, manifest) is cache first: those files are immutable. */
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic" && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match("./"));
    })
  );
});


/* ============================================================================
   WEB PUSH (v321)

   THE PUSH CARRIES NO PAYLOAD, ON PURPOSE. Encrypting one per RFC 8291 is a lot of fiddly
   crypto to get exactly right in a Worker, and the text would go stale between being sent
   and being read. So the push is a WAKE: this worker comes to life, reads the live state,
   and writes the banner from what is true now.

   THE KEY LIVES IN IndexedDB, not localStorage, because a service worker cannot see
   localStorage at all. The app writes it there when you turn alerts on. Without it the
   summary read is refused, and rather than lie about the count we show a banner that says
   only that something needs a look.
   ============================================================================ */
const KEYDB = "salt-push", KEYSTORE = "kv";

function idb(mode, fn) {
  return new Promise((resolve) => {
    let req;
    try { req = indexedDB.open(KEYDB, 1); } catch { return resolve(null); }
    req.onupgradeneeded = () => { try { req.result.createObjectStore(KEYSTORE); } catch {} };
    req.onerror = () => resolve(null);
    req.onsuccess = () => {
      try {
        const tx = req.result.transaction(KEYSTORE, mode);
        const r = fn(tx.objectStore(KEYSTORE));
        r.onsuccess = () => resolve(r.result === undefined ? true : r.result);
        r.onerror = () => resolve(null);
      } catch { resolve(null); }
    };
  });
}
const getKey = () => idb("readonly", (st) => st.get("writeKey"));
/* THE MARK: the moment of the newest customer line already shown, kept here beside the key. `idb` answers true
   for a key never written, so only a string is a mark. */
const getSince = () => idb("readonly", (st) => st.get("since")).then((v) => (typeof v === "string" ? v : null));
const putSince = (at) => idb("readwrite", (st) => st.put(String(at), "since"));
/* THE INFORM MARK (19 Oct 2026): the moment of the newest "the system did something" banner already shown, so one is shown once */
const getISince = () => idb("readonly", (st) => st.get("isince")).then((v) => (typeof v === "string" ? v : null));
const putISince = (at) => idb("readwrite", (st) => st.put(String(at), "isince"));
/* WHAT THE SYSTEM DID, in words and nothing else (the Desk informs; Salt Admin acts). No code, name or amount. */
const INFORM = { folded: ["Folded and live", "The new version is live.", "./desk"],
  "fold-refused": ["A fold was refused", "Open the desk to see why.", "./desk"],
  "suite-red": ["The suite failed on the live build", "The desk is working; the next session reads the run.", "./desk"],
  stock: ["A stock light changed", "Open Stock to see which.", "./desk#stock"],
  /* 27 Dec 2026: the two ways a statement is built were compared after a publish and did not match, or could not be compared for too long (tools/stmt-compare.mjs) */
  stmt: ["The statement check needs a look", "Customers have the usual statement; a session reads the run.", "./desk"],
  /* 14 Nov 2026: the 09:00 digest's word on git's copy of the Book (src/worker.js exportAlarm), sent on the digest's own salt wake */
  export: ["No export of the Book to git yet today", "The Book holds every row; the export can be dispatched by hand.", "./desk"],
  "export-unchecked": ["The day's export could not be checked", "GitHub did not answer the desk at 09:00.", "./desk"] };

/* THE STATUS IS ONE BANNER, NOT A PILE. It keeps a single tag, so a second wake REPLACES the first rather than
   stacking behind it: four a day that each replace the last is a glance; four that queue up is a chore, and a
   chore gets swiped away unread.
   A CUSTOMER'S LINE IS THE EXCEPTION (29 Sep 2026): EACH LINE IS A BANNER OF ITS OWN, tagged by its moment so none
   replaces another. The summary hands over the lines newer than the mark sent as `?since=` (at most three); once
   they are shown the mark moves to the newest, so a line is shown once. */
const n1 = (n, one, many) => (n === 1 ? "1 " + one : n + " " + many);
/* WHAT WAITS, BY DEADLINE, soonest first, a group a line: Now, then Today, then the orders acknowledged and still waiting on
   him, on a last line with no group word (a by-when comes later). Nothing here is a code, a name or an amount. */
function tail(s) {
  const now = [], today = [], out = [];
  if (s.refunds) now.push("pay back " + n1(s.refunds, "refund", "refunds"));   /* v759: money he is holding that is somebody else's */
  if (s.pending) today.push("approve " + n1(s.pending, "row", "rows"));
  if (s.refused) today.push("check " + n1(s.refused, "refused entry", "refused entries"));
  if (now.length) out.push("Now: " + now.join(", ") + ".");
  if (today.length) out.push("Today: " + today.join(", ") + ".");
  const rest = (s.orders || 0) - (s.placed || 0);   /* only a placed order is his to acknowledge; the rest are rows (v766) */
  if (rest > 0) out.push(n1(rest, "order", "orders") + " waiting on you.");
  return out.join("\n");
}
const withTail = (line, t) => (t ? line + "\n" + t : line);

async function banners() {
  const key = await getKey(), since = await getSince(), isince = await getISince();
  let s = null;
  try {
    const q = [since ? "since=" + encodeURIComponent(since) : "", isince ? "isince=" + encodeURIComponent(isince) : ""].filter(Boolean).join("&");
    const r = await fetch("push/summary" + (q ? "?" + q : ""), { cache: "no-store", headers: key ? { "X-Salt-Key": key } : {} });
    if (r.ok) s = await r.json();
  } catch { /* offline, or the desk is down: fall through to the generic banner */ }

  if (!s) {
    return { list: [{ title: "Something needs a look", body: "The desk could not say what just now. Open it to see.", tag: "salt" }], newest: null };
  }
  const list = [];
  /* THE SYSTEM'S OWN NEWS, shown once (19 Oct 2026, P5): past the mark, and only a kind this worker knows */
  const inf = s.inform && INFORM[s.inform.k] && typeof s.inform.at === "string" && (!isince || s.inform.at > isince) ? s.inform : null;
  const informed = inf ? [{ title: INFORM[inf.k][0], body: INFORM[inf.k][1], tag: "i-" + inf.k, url: INFORM[inf.k][2] }] : [];
  /* THE SPLIT (19 Oct 2026, P4): once Salt Admin holds a subscribed device, what waits on his decision is Salt Admin's and the Desk
     says only what informs: a refund he holds (Now), and the system's own news. Nothing left, a quiet line stands so a push shows one. */
  if (s.adminOn) {
    const only = s.refunds ? [{ title: "Waiting on you", body: "Now: pay back " + n1(s.refunds, "refund", "refunds") + ".", tag: "salt" }] : [];
    const mine = informed.concat(only);
    return { list: mine.length ? mine : [{ title: "Salt Desk is up to date", body: "Nothing to tell.", tag: "salt" }], newest: null, inform: inf ? inf.at : null };
  }
  const lines = (s.lines || []).filter((x) => x && typeof x.at === "string" && typeof x.t === "string").slice(0, 3);
  for (const x of lines) list.push({ title: "A customer wrote", body: "“" + x.t + "”", tag: "m-" + x.at, url: "./desk#orders/newest" });
  const newest = lines.length ? lines[lines.length - 1].at : null;
  const t = tail(s);

  /* v760: WHAT A CUSTOMER JUST DID LEADS OVER WHAT IS MERELY WAITING. A payment or a withdrawal is
     minutes old and is why this wake was sent; the count of orders waiting was as true an hour ago.
     It still opens Orders, because that is where the answer to it is.
     S11 11.16: THE NEWS NAMES THE KIND OF ACT AND NOTHING ELSE (src/orders.js NEWS_WORD), so it is taken
     only in letters and spaces: a roster code or an amount carries a digit and never reaches the title.
     "A customer wrote" is that news for a line, and a line shown above says it already: it is not repeated. */
  if (s.news && /^[A-Za-z ]{1,60}$/.test(String(s.news)) && !(lines.length && s.news === "A customer wrote")) {
    const what = s.news === "A customer says they paid" ? "Check it arrived, then tap Received or Not found."
      : s.news === "A customer cancelled" ? "Tap to see which order." : "Open the desk to look.";
    list.push({ title: s.news, body: withTail(what, t), tag: "salt", url: "./desk#orders/newest" /* the card of the newest act, which is what woke him (S11) */ });
    return { list: list.concat(informed), newest, inform: inf ? inf.at : null };
  }
  /* A CUSTOMER ORDER LEADS (16 Sep 2026): it is the one thing here a customer is waiting on, so it
     is the title, and a tap opens the Orders card where it is acknowledged. IT DOES NOT HIDE
     THE REST (v759): the list below it says what else waits.
     24 Sep 2026: ONLY A PLACED ORDER IS HIS TO ACKNOWLEDGE. `orders` counts the acknowledged ones as
     well, which are rows (v766), so those are named in the tail and never asked to be acknowledged. */
  const placed = s.placed || 0;
  if (placed) {
    list.push({ title: placed === 1 ? "New order" : placed + " new orders",
      body: withTail(placed === 1 ? "Acknowledge it on Salt Admin." : "Acknowledge them on Salt Admin.", t), tag: "salt", url: "./desk#orders/newest" });
    return { list: list.concat(informed), newest, inform: inf ? inf.at : null };
  }
  if (t) list.push({ title: "Waiting on you", body: t, tag: "salt", url: (s.orders || 0) > 0 ? "./desk#orders" : undefined });
  /* a push must show something: a line counts, and only when there is none does "All square" stand */
  else if (!lines.length && !informed.length) list.push({ title: "All square", body: "Nothing waiting, and nothing owed a decision.", tag: "salt" });
  return { list: list.concat(informed), newest, inform: inf ? inf.at : null };
}

/* A PUSH WAKES AN OPEN DESK (26 Sep 2026). The banner reached only this worker, so a desk already on
   screen learnt of a new build at its next ten-second /rev tick and of a new row at Approve's thirty-second
   poll, or at a reload. So every desk this worker controls is told as well, beside the banner and not after
   it, since the banner waits on a read of its own. The worker only says so: `{salt:'wake'}` carries no code,
   name or amount, and the page decides what to read, under its own busy, hidden and focus guards
   (tools/build.mjs, the PWA block). A desk that cannot be told never stops the banner or the others. */
function wakeDesks() {
  try {
    return clients.matchAll({ type: "window" })
      .then((list) => { for (const c of list) { try { c.postMessage({ salt: "wake" }); } catch (x) { /* the next desk */ } } })
      .catch(() => {});
  } catch (x) { return Promise.resolve(); }
}

self.addEventListener("push", (e) => {
  e.waitUntil(Promise.all([wakeDesks(), banners().then(async (r) => {
    for (const b of r.list) {
      await self.registration.showNotification(b.title, {
        body: b.body,
        tag: b.tag,
        renotify: true,
        icon: "./icon-192.png",
        badge: "./icon-192.png",
        data: { url: b.url || "./" },
      });
    }
    if (r.inform) await putISince(r.inform);   /* the inform mark moves once its banner is shown */
    if (r.newest) await putSince(r.newest);   /* the mark moves only once its lines are shown */
  })]));
});

/* Focus the desk if it is already open rather than opening a second copy of it, and take it to
   the view the banner names. */
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const want = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (c.url.indexOf(self.registration.scope) === 0 && "focus" in c) {
        return c.focus().then((w) => (w && w.navigate && w.url !== want ? w.navigate(want).catch(() => w) : w));
      }
    }
    return clients.openWindow(want);
  }));
});
