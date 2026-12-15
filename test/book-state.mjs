/* test/book-state.mjs (16 Dec 2026, S2's counter of the speed plan, Wave 3 of the sequence): THE BOOK'S STATE, ONE NUMBER.
 * BOOK_STATE is raised by bookDirty() at every place that changes what the walk reads or what the book holds, and by a walk outside any
 * render that reads otherwise than that book's last one (walkSeen, kept under the book and the wavgBuy the walk was handed). One window on
 * the frozen master, its clock pinned to 20 Nov 2026.
 *   B1  each writer raises it: applyOverlay, a served Book taken (bookApply), a restock date read that moved (expLoad), one he sets
 *       (expPost), a party pushed into the roster (loadAdded)
 *   B2  and none raises it for nothing: a refused Book, a date read the same, a party already in the roster
 *   B3  a row pushed and walked by hand raises it, the same walk again leaves it, and the row taken away raises it once more
 *   B4  walks that change nothing leave it: recompute(), eachBook(), every book put in view and back, allActions(), render(), expDraw()
 *   B5  a walk inside a render is neither compared nor kept: a row pushed and rendered leaves the counter and the kept walks as they were
 *   B6  a book's first outside walk has nothing to differ from, and a walk that cannot be written as text raises it
 *   B7  a lot pushed, then a render (whose walk moves wavgBuy and is not kept), then a walk by hand: the walk by hand still raises it
 * Every assertion is red under its own mutation (test/book-state.mutations.json). Invented codes only. */
import { openMaster } from "../tools/payload.mjs";

const AT = Date.UTC(2026, 10, 20, 4, 0, 0);
const pin = (win) => {
  const D = win.Date;
  win.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(AT); } static now() { return AT; } };
};

export async function run({ ok }) {
  const { w } = await openMaster(process.env.SALT_MASTER || undefined, { before: pin });
  const J = JSON.stringify;
  const rd = (e) => { try { return JSON.parse(String(w.eval("JSON.stringify(" + e + ")"))); } catch (x) { return { threw: String((x && x.message) || x) }; } };
  const st = () => w.eval("BOOK_STATE");
  try {
    /* B1 and B2: the writers */
    const raised = {}, still = {};
    let s = st(); w.eval("applyOverlay()"); raised.applyOverlay = st() - s;

    const book = rd(`(function(){var b={};Object.keys(BOOK_LISTS).forEach(function(k){b[k]=BOOK_LISTS[k];});Object.keys(BOOK_DOCS).forEach(function(k){b[k]=BOOK_DOCS[k];});
      b.STATED_STOCK=BOOK_STATED;b.QUEUE_COMMITTED=BOOK_MARK;return b;})()`);
    s = st(); const why = w.eval("(j=>bookApply(j))").call(w, JSON.parse(J({ ok: true, rev: 5, booked: [], book })));
    raised.bookApply = why === null ? st() - s : "refused: " + why;
    const old = JSON.parse(J(book)); old.QUEUE_COMMITTED = "2000-01-01T00:00:00Z";
    s = st(); const whyOld = w.eval("(j=>bookApply(j))").call(w, JSON.parse(J({ ok: true, rev: 6, booked: [], book: old })));
    still.bookApplyRefused = whyOld ? st() - s : "taken";
    w.eval("applyOverlay()");

    w.SALT_CLOUD = true;
    let answer = { salt: "2099-02-03" };
    w.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true, expected: answer }) });
    w.eval("EXPECTED={};EXPECTED_READ=true;");
    s = st(); await w.eval("expLoad(true)"); raised.expLoad = st() - s;
    s = st(); await w.eval("expLoad(true)"); still.expLoadSame = st() - s;
    w.document.body.insertAdjacentHTML("beforeend", '<input id="exp_salt" value="2099-03-04">');
    answer = { salt: "2099-03-04" };
    s = st(); await w.eval("expPost('salt')"); raised.expPost = st() - s;
    s = st(); await w.eval("expPost('salt')"); still.expPostSame = st() - s;

    w.localStorage.setItem("saltAddedParties", J([{ code: "ZT9-ADD" }]));
    s = st(); w.eval("loadAdded()"); raised.loadAdded = st() - s;
    s = st(); w.eval("loadAdded()"); still.loadAddedKnown = st() - s;
    w.localStorage.removeItem("saltAddedParties");

    const names = ["applyOverlay", "bookApply", "expLoad", "expPost", "loadAdded"];
    for (const n of names) ok(raised[n] === 1, "B1: " + n + " raises the book's state counter once: " + J(raised[n]));
    for (const n of Object.keys(still)) ok(still[n] === 0, "B2: " + n + " leaves the counter: " + J(still[n]));

    /* B3: a row pushed and walked by hand */
    const b3 = rd(`(function(){var o={},day=new Date(TODAY.getTime()-10*864e5).toISOString().slice(0,10);
      recompute();var s0=BOOK_STATE;
      var row={date:day,customer:'ZT9-TST',product:PROD,qty:2,total:200,cash:0,deliveredQty:2,rid:'sZT9'};
      sales.push(row);
      try{recompute();o.pushed=BOOK_STATE-s0;var s1=BOOK_STATE;recompute();o.again=BOOK_STATE-s1;}
      finally{sales.splice(sales.indexOf(row),1);}
      var s2=BOOK_STATE;recompute();o.gone=BOOK_STATE-s2;return o;})()`);
    ok(b3.pushed === 1, "B3: a row pushed and walked by hand raises the counter: " + J(b3));
    ok(b3.again === 0, "B3: the same walk again leaves it: " + J(b3));
    ok(b3.gone === 1, "B3: the row taken away and walked raises it once more: " + J(b3));

    /* B4: walks that change nothing */
    const b4 = rd(`(function(){var o={},k=PROD;recompute();eachBook(function(p){return p;});liveBooks().forEach(function(p){setProd(p);});setProd(k);
      var s0=BOOK_STATE;
      recompute();o.recompute=BOOK_STATE-s0;
      eachBook(function(p){return p;});o.eachBook=BOOK_STATE-s0;
      liveBooks().forEach(function(p){setProd(p);});setProd(k);o.views=BOOK_STATE-s0;
      SESSION_MEMO=null;railCounts._c=null;allActions();o.allActions=BOOK_STATE-s0;
      render();o.render=BOOK_STATE-s0;
      expDraw();o.expDraw=BOOK_STATE-s0;
      o.books=liveBooks().length;return o;})()`);
    ok(b4.books >= 2 && ["recompute", "eachBook", "views", "allActions", "render", "expDraw"].every((n) => b4[n] === 0),
      "B4: walks that change nothing leave the counter, every book put in view and back included: " + J(b4));

    /* B5: a walk inside a render is neither compared nor kept */
    const b5 = rd(`(function(){var o={},day=new Date(TODAY.getTime()-10*864e5).toISOString().slice(0,10);
      recompute();var k0=JSON.stringify(walkSeen._k),s0=BOOK_STATE;
      var row={date:day,customer:'ZT9-TSU',product:PROD,qty:3,total:300,cash:0,deliveredQty:3,rid:'sZT8'};
      sales.push(row);
      try{render();o.state=BOOK_STATE-s0;o.kept=JSON.stringify(walkSeen._k)===k0;}
      finally{sales.splice(sales.indexOf(row),1);}
      recompute();return o;})()`);
    ok(b5.state === 0 && b5.kept === true, "B5: a walk inside a render is neither compared nor kept: " + J(b5));

    /* B6: a first walk, and a walk that cannot be written */
    const b6 = rd(`(function(){var o={},s0=BOOK_STATE;
      walkSeen('zz-first',{a:1});o.first=BOOK_STATE-s0;
      var cyc={};cyc.self=cyc;var s1=BOOK_STATE;walkSeen('zz-loop',cyc);o.loop=BOOK_STATE-s1;
      delete walkSeen._k['zz-first'];delete walkSeen._k['zz-loop'];return o;})()`);
    ok(b6.first === 0, "B6: a book's first outside walk has nothing to differ from: " + J(b6));
    ok(b6.loop === 1, "B6: a walk that cannot be written as text raises the counter: " + J(b6));

    /* B7: a render in between never makes the next outside walk a first one (review of 16 Dec 2026) */
    const b7 = rd(`(function(){var o={},day=new Date(TODAY.getTime()-1*864e5).toISOString().slice(0,10);
      recompute();var w0=wavgBuy,s0=BOOK_STATE;
      var lot={qty:12.5,total:2000,cash:2000,handover:'collected',supplier:'ZT9-SUP',freight:25,status:'paid',product:PROD,date:day,receivedOn:day,receivedQty:12.5,paidOn:day,rid:'pZT9'};
      purchases.push(lot);
      try{render();o.moved=wavgBuy!==w0;o.render=BOOK_STATE-s0;recompute();o.walk=BOOK_STATE-s0;}
      finally{purchases.splice(purchases.indexOf(lot),1);}
      recompute();return o;})()`);
    ok(b7.moved === true && b7.render === 0 && b7.walk === 1, "B7: a lot pushed, a render that moves wavgBuy, then a walk by hand: the walk still raises the counter: " + J(b7));
  } finally { try { w.close(); } catch (e) { /* best effort */ } }
}
