/* src/statement.js: THE STATEMENT'S RULES, ONE COPY.
 *
 * What a customer may see of their account and how the document reads: the rows, the workings, the refunds, what is owed and what is to
 * pay now. Lifted word for word out of tools/make_statements.mjs (docs/plan-statement-on-read.md, step 1), so the publish and the
 * Desk's Worker build one document from one text. Nothing here reads a file, a store or a global, nor a clock where a moment is handed in: the book, the rules and the
 * drawing are handed in, and each call of statementEngine makes a set of its own over the book it is given.
 *   book   ledger/book.json's shape: sales, customerRefunds, PROD_ORDER
 *   rules  { holdTerm(), stageDays() }: the days after a handover that a payment is due, prices hide and the account locks
 *   draw   the site's marks and words: psymSvg, markThumbHtml, PSHAPE, MON3, PFAM, pvarOf, BOOK_INDEX, EN, fill, and statementCss for an
 *          issue's own page (the live document carries none)
 * The money arithmetic is engine/position.mjs's. No name is ever here: an issue prints the code, the live document the username. */
import POSITION_ENGINE from "../engine/position.mjs";

export function statementEngine(book, rules, draw) {
const { psymSvg, markThumbHtml, PSHAPE, MON3, PFAM, pvarOf, BOOK_INDEX, EN, fill, statementCss } = draw;
const { holdTerm, stageDays } = rules;
/* plan version 7 (One list): a live line carries its day, goods, delivery and book as data, so the Counter joins it to the order that holds it.
   The book is its place in BOOK_INDEX (stmt/page.js), never a product word; no key and nothing the line does not already say. */
/* each variant after the marks, so two variants of one family keep two indexes; the list only grows (BOOK_INDEX in
   stmt/page.js, which the page's BOOKIX reads too), so a new book never moves a line's place */
const famOf = (p) => { const k = String(p || "").toLowerCase(); return Object.hasOwn(PFAM, k) ? PFAM[k] : k; };
const bookIx = (p) => { const i = BOOK_INDEX.indexOf(p || "salt"); return i < 0 ? -1 : i; };
/* the desk globals the lifted functions read, bound to the same sources the desk binds
   them to: the book's own declarations, and the position engine's own functions. `let`, for liveFor alone */
let sales = book.sales;
/* the books in the BOOK's own order, salt first. By the owner's standing rule,
   salt comes before oil wherever the two appear separately. An id the order does
   not name sorts last rather than being dropped, which is the same rule PROD_IDS keeps on the
   desk, so a book registered but not yet placed still prints. */
const bookOrder = (ids) => {
  const o = book.PROD_ORDER || ["salt"];
  return ids.slice().sort((a, b) => {
    const i = o.indexOf(a), j = o.indexOf(b);
    return (i < 0 ? 99 : i) - (j < 0 ? 99 : j);
  });
};
let customerRefunds = book.customerRefunds || [];
const { txStat, txDates, txOwed } = POSITION_ENGINE;   /* what they owe is the goods and the delivery together */
const esc = x => ('' + (x == null ? '' : x)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* "DD Mon YYYY" off a Date's own clock; the month from MON3, because en-GB writes Sept */
const dmy = t => String(t.getDate()).padStart(2, '0') + ' ' + MON3[t.getMonth()] + ' ' + t.getFullYear();
/* A BOOK'S DAY IS ITS OWN DIGITS. new Date('2026-09-20') is midnight in UTC, and dmy reads the clock the
   tool runs on, so west of UTC every date printed a day early. A YYYY-MM-DD string is written from its digits, no clock read. */
const dayOf = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? m[3] + ' ' + MON3[+m[2] - 1] + ' ' + m[1] : null; };
const codeOf = n => n; /* the desk's codeOf is newIds[n]||n and newIds is {} post-rekey: identity */

/* ============ STATEMENT OF ACCOUNT ============
   A customer asked for his own record, so the desk can now hand one over. This is the
   only artefact that leaves the desk describing a NAMED party's dealings, and the whole
   design is about what it must NOT contain.

   THE RULE: STRUCTURED FACTS ONLY, NEVER THE SELLER'S PROSE.
   Every note in this ledger is written for him, not for the buyer, and several are about
   his own bookkeeping: "recorded as 9.47 delivered in error", "the 200 booked as
   received was NEVER PAID", "delivery audit", "account audit". None of that is the
   customer's business, and no filter over free text is safe enough to be trusted with
   it. So the statement is BUILT rather than copied: date, quantity, unit price, total,
   what was paid and when, what was collected and when, what remains. Nothing else.

   NEVER LEAVES THE DESK, at any setting:
     cost, margin, margin %       what the salt cost and what it earned
     shrinkage, replacement cost  the desk's own economics
     tier names, floors, cards    the pricing structure behind the number he paid
     any other party              codes, names, or the fact that they exist
     internal notes and audits    every free-text field on the order
   A test greps a generated statement for each of these before it can be trusted.

   WHAT HE ALREADY KNOWS, and therefore may have: what he ordered, what he agreed to
   pay, what he handed over and when, what he collected and when, and what is still
   between them. A settlement in kind is included because he agreed to it, but stated as
   an amount and a date rather than with the reasoning that sits behind it here. */
/* THE BUCKET IS NOT ITS OWN PERSON. An associate's -R account holds
   what they bought to sell on, so their statement reads their code AND their bucket, the bucket's
   rows marked as bought for resale, and a bucket never has a statement of its own. */
/* one delivery for a trip of several orders, said so beside its figure; never a product word (rule 2 of the site) */
const tripSaid=(r)=>r.tripN>1?' for one trip of '+r.tripN+' orders':'';
function stmtRows(party,o){
  o=o||{};
  const from=o.from?new Date(o.from):null, to=o.to?new Date(o.to):null;
  return sales.filter(s=>POSITION_ENGINE.ownsCode(party,s.customer)).filter(s=>{
    const d=new Date(s.date);
    const st=txStat(s).order;
    /* A PENDING ORDER IGNORES THE DATE WINDOW. It is an open commitment, not an
       event in a period, and it is still open on the day the statement is issued whatever
       date sits on it. Leaving it to the window makes inclusion arbitrary: a pending order
       dated just after the cut-off is silently dropped while one dated just before appears,
       and two customers in the same position get different statements for no reason either
       of them could see. An order the customer agreed to and has not yet acted on belongs on
       their statement, full stop. */
    if(st!=='Pending'){
      if(from&&d<from)return false;
      if(to&&d>to)return false;
    }
    if(st==='Pending'&&!o.pending)return false;
    if(st==='Completed'&&!o.completed)return false;
    if(st!=='Pending'&&st!=='Completed'&&!o.open)return false;
    return true;
  })
  /* UNDATED ROWS SORT LAST, they do not sort at random. A row may carry no
     date: three do on the book today, two cancelled and one live. new Date(undefined) is an
     Invalid Date and every comparison with it yields NaN, so the comparator is inconsistent
     and where those rows land is left to the sort implementation, which means the same book
     can print two different orderings. tools/sort-ledger.mjs puts undated pending rows last
     for the same reason; this agrees with it. */
  .sort((a,b)=>{
    const ta=a.date?new Date(a.date).getTime():NaN, tb=b.date?new Date(b.date).getTime():NaN;
    const na=isNaN(ta), nb=isNaN(tb);
    if(na&&nb)return 0;
    if(na)return 1;
    if(nb)return -1;
    return ta-tb;
  }).map(s=>{
    const st=txStat(s), d=txDates(s);
    const paidCash=+(s.cash||0), inKind=+(s.settledRM||0);
    const got=+(s.deliveredQty||0), inKindUnits=+(s.settledKg||0);
    /* A write-off is no longer a balance, but the actual cash and in-kind stay on the row.
       Other rows keep their full balance: txAdvance alone would drop a ready order's unpaid part. */
    const balance=+(txOwed(s)-paidCash-inKind).toFixed(2);
    const writtenOff=POSITION_ENGINE.txWrittenOff(s);
    const owed=s.defaulted?0:balance;
    /* a cross-reference is included ONLY when it points at another of HIS OWN orders;
       anything pointing elsewhere is another party's business and is dropped */
    const links=[];
    (s.amend||[]).forEach(a=>{
      (a.refKeys||[]).forEach(k=>{
        const m=/^([^|]+)\|([^|]+)\|/.exec(k||'');
        if(m&&POSITION_ENGINE.ownsCode(party,m[1]))links.push(m[2]);
      });
    });
    /* A GIFT MUST NOT READ AS A CHARGE. Goodwill salt is booked in-kind at a
       value so it does not fall out of the ledger as shrinkage, but the customer never
       owed that money and showing him an amount he did not pay invites the exact
       question the statement exists to prevent. So it carries nil and says why. */
    /* A GIFT IS A ROW THE CUSTOMER PAID NOTHING FOR, and the rebate flag alone
       does not say that. It says the order was settled by redeeming an award, and an award can
       settle PART of an order: three live rows are part cash and part award, s025 at 17 against
       107, s053 at 90 against 180, s068 at 160 against 240. Reading the flag as "the
       whole row was free" printed each of them as nil and "no charge", and dropped BOTH the charge
       and the customer's own cash out of the footer: 527 of charges and 267 of money they had
       actually paid, on statements that go to them. CI4-OKR's document said an order he paid 90
       for was free.
       AND goodwill IS THE OTHER HALF OF THE SAME RULE. It is a separate flag in the engine's own
       correctable table, the walk drops those rows from revenue, and the editor's hint says
       "excluded from revenue everywhere"; the tool read only rebate, so a goodwill gift with no
       rebate beside it would have been billed at full value. The only goodwill row on the book
       today carries rebate as well, which is what has been hiding it. */
    /* A GIFT OWES NOTHING, and a rebate row is a gift only when nothing is owed on it.
       The flag plus "no cash" makes the row print "no charge" while its unsettled value still goes
       into Outstanding: a goodwill unit with nothing booked in kind reads "nil ... Outstanding 100".
       Goodwill is out of the priced set by definition; a rebate row with a balance prints its
       charge and the balance due. */
    const gift=!!s.goodwill||(!!s.rebate&&paidCash<=0.009&&owed<=0.009);
    /* THE PART OF AN
       ORDER THEIR REWARD PAID IS NAMED, NEVER VALUED. A sale he marks at entry carries coverUnits and coverRM (the
       desk's coverPlan): reward spent, at cost, on the gap to their own price. A reward unit is valued at cost (coverPlan's
       rm = kg x cost), so an amount figure of the cover would hand a customer salt's own cost per unit: the document
       carries a FLAG, never coverRM, and the row's own total stays goods plus delivery, the cover never added in. What is
       owed is untouched, txOwed less the money. A gift and a cancelled order carry none, counting in nothing. */
    const cover=(!gift&&st.order!=='Cancelled'&&+s.coverUnits>0&&+s.coverRM>0)?1:0;
    /* the rows of one trip share its one delivery, said once on the row that carries it. Asked of a row on a trip alone, and with that trip's rows alone:
       what is handed over is looked at row by row, so the whole list, asked for each row, grew with the rows times the book. */
    const trip=s.trip?POSITION_ENGINE.tripRows(sales.filter(x=>x.trip===s.trip),s).length:0;
    /* THE ROW CARRIES ITS OWN rid. Nothing on the document prints it, but without it a
       statement row cannot be traced back to the book row it came from, and any check over these
       figures has to match on party, date and quantity: CH4-MAL has two orders on one day of one
       unit each, 110 and 11.50, so that match is ambiguous on this very book and reports a
       correct statement as wrong. */
    /* THE ROW SAYS WHICH BOOK IT IS. stmtRows filters by party and never by product, so a
       customer who holds two books got one table with no way to tell the rows apart and a footer
       that ADDED their quantities: six customers on this book today. An absent product is salt,
       the book's own convention (docs/PRODUCTS.md section 6). It travels as an id and is DRAWN as
       a mark, never written as a word: rule 2 of this site is that a product is a mark. */
    return {rid:s.rid||null,product:(s.product||"salt"),gift:gift,resale:s.customer!==party,date:s.date,qty:s.qty,total:gift?0:s.total,
      writtenOff:gift?0:writtenOff,
      defaultUncharged:s.defaulted&&!gift?Math.max(0,balance-writtenOff):0,
      unit:s.qty>0?+((s.total)/s.qty).toFixed(2):0,delivery:+(s.delivery||0),   /* the rate is on the goods */
      ...(trip>1?{tripN:trip}:{}),
      cover:cover,
      paidCash:paidCash,inKind:inKind,got:got,inKindUnits:inKindUnits,
      /* PENDING COUNTS NOWHERE, on a statement as everywhere else. An order
         agreed with nothing paid and nothing collected is an intention, not a debt, and
         showing its value as OUTSTANDING would tell a customer he owes money for salt he
         has never received. The desk has run on that rule; the statement was
         quietly breaking it, and these go out to people. */
      owed:(st.order==='Pending'||st.order==='Cancelled'||gift)?0:(owed>0.009?owed:0),
      pendingOrder:st.order==='Pending',
      /* A CANCELLED ORDER IS NOT A BILL, so txStat is asked for 'Cancelled'. Otherwise an order
         agreed at 90 and cancelled with nothing moved either way (CC5-OKR's carries the note
         "counts nowhere") comes out of the statement builder as 90 outstanding and 1 unit owed.
         It stays on the page, because the customer agreed to it and remembers it, and a statement
         that silently drops it invites the question it exists to answer. But it counts in
         nothing. */
      cancelled:st.order==='Cancelled',
      /* THE BOOK STORES THIS DATE IN TWO PLACES AND THE TOOL READ ONE. A row
         cancelled through the amendment trail carries a Cancellation step; a row cancelled by a
         Correction carries a top-level cancelledOn and no trail at all. Three of the five cancelled
         rows on the book are the second kind, and two of those carry no order date either, so the
         customer received a struck-through quantity, an amount and the bare word cancelled against
         an order he had no way to identify. The trail wins where both exist, because a folded step
         is the event and the field is the summary of it. */
      cancelledOn:(st.order==='Cancelled'
        ? (((s.amend||[]).filter(a=>a.kind==='Cancellation')[0]||{}).date||s.cancelledOn||null) : null),
      /* AGREED ON IS EXPOSED BECAUSE AN UNDATED PENDING ROW HAS NO OTHER DATE. It is not a substitute for `date` and must not be used as one: on
         three of its four rows on the book it sits beside `date` and equals it, so it is
         its own fact rather than a fallback. Only the date CELL of an undated row reads
         it, and only because such a row otherwise reaches a customer with no date at all. */
      agreedOn:s.agreedOn||null,
      /* WHAT HE IS OWED IN SALT, which is the figure a dispute actually turns on.
         deliverable = ordered LESS anything withheld by agreement to settle an earlier
         balance; toGet = deliverable LESS what he has already carried away. */
      deliverable:+(s.qty-inKindUnits).toFixed(4),
      toGet:+(s.qty-got-inKindUnits).toFixed(4),
      paidOn:d.pOn||null,gotOn:d.dOn||null,
      state:gift?'No charge'
            :s.defaulted?'Written off'
            :st.order==='Pending'?'Agreed, nothing moved yet'
            :(owed>0.009?'Balance outstanding'
              :(+(s.qty-got-inKindUnits).toFixed(4)>0.009?'Paid in full'
                :'Settled')),
      links:[...new Set(links)]};
  });
}
/* ============ THE RECONCILIATION ============
   A statement that states a figure is no use in a dispute; one that SHOWS how the figure
   was reached settles it. When salt has been withheld to clear an earlier money balance,
   the customer cannot check the result without seeing the whole chain: which orders were
   short, by how much, what those shortfalls came to, and the rate at which that money was
   turned into salt.
   So this reconstructs it from the ledger rather than from anyone's memory. The Linked
   step carries refKeys pointing at the orders it settled; each of those is read for what
   was billed and what was actually paid, and the difference is the shortfall. The rate is
   then derived by division rather than quoted, so it cannot disagree with the figures
   above it.
   IT REVEALS THE UNIT RATE, and that is deliberate. You cannot prove a
   conversion from money into goods without naming the rate used. It appears ONLY inside a
   reconciliation, only for the order that carries the offset, and it is the customer's own rate. */
function stmtRecon(party,rows){
  const out=[];
  sales.filter(s=>POSITION_ENGINE.ownsCode(party,s.customer)&&(s.settledKg||0)>0.0001).forEach(s=>{
    const unitsOff=+s.settledKg;
    const keys=[];
    (s.amend||[]).forEach(a=>{(a.refKeys||[]).forEach(k=>{if(k&&POSITION_ENGINE.ownsCode(party,k.split('|')[0]))keys.push(k);});});
    const legs=[...new Set(keys)].map(k=>{
      const t=sales.find(x=>POSITION_ENGINE.ovKey(x)===k);   /* V4a: a refKey is spelt as the engine keys the row, carriage and product in it */
      if(!t)return null;
      const billed=+txOwed(t), paidCash=+(t.cash||0);
      /* THE SHORTFALL IS READ FROM A FIELD THE SETTLEMENT HAS ALREADY FILLED. The fold
         credits an in-kind settlement INTO the leg's cash, as a Fulfilment step carrying `ref` to
         the order that settled it: s003 holds cash 600 with a step of 50 ref to an earlier order. So by
         statement time billed less cash is 0 on every settled leg, and reading it would print
         Short 0.00, Carried forward 0.00 and 0.00 at 0.00 a unit, with noLegs not firing because
         the legs exist. The shortfall the walk explains is what those steps credited; a leg with
         no such step is still unpaid and reads billed less cash. Paid in cash is then what
         was paid in money, which is the figure the column names. */
      const settledHere=+(t.amend||[]).filter(a=>a.ref&&+a.cash>0.009).reduce((a,x)=>a+(+x.cash),0).toFixed(2);
      const short=settledHere>0.009?settledHere:+(billed-paidCash).toFixed(2);
      return {date:t.date,qty:t.qty,billed:billed,paid:+(billed-short).toFixed(2),short:short};
    }).filter(Boolean).sort((a,b)=>new Date(a.date)-new Date(b.date));
    const shortTot=+legs.reduce((a,x)=>a+x.short,0).toFixed(2);
    const rate=unitsOff>0?+(shortTot/unitsOff).toFixed(2):0;
    const collected=+(s.deliveredQty||0);
    /* NOT EVERY OFFSET IS AGAINST AN EARLIER ORDER. This walk was written for
       the case where salt was withheld to clear unpaid balances on previous SALES, and
       it assumes those sales exist. CS6-PER's 6.5 unit went against a cash advance,
       which is not in the sales ledger at all, so the walk found no legs and printed a
       table of zeros: "carried forward 0.00", "0.00 at 0.00 a unit is 6.5 unit". That
       is not merely ugly, it is unintelligible, and it was in a file about to be sent.
       So the no-leg case is flagged here and told plainly rather than tabulated. */
    out.push({order:{date:s.date,qty:s.qty,total:s.total,paid:+(s.cash||0)},
      noLegs:legs.length===0||shortTot<=0.009,   // legs that carry no shortfall explain nothing, and are told plainly
      legs:legs,shortTot:shortTot,unitsOff:unitsOff,rate:rate,
      deliverable:+(s.qty-unitsOff).toFixed(4),
      collected:collected,
      owed:+(s.qty-unitsOff-collected).toFixed(4),
      payments:(s.amend||[]).filter(a=>+a.cash>0.009).map(a=>({date:a.date,rm:+a.cash}))});
  });
  return out;
}
/* A REFUND IS SOMETHING HE KNOWS ABOUT, and the statement had no line for it.
   If he overpaid and money came back, that is his record as much as any order, and a
   statement that omits it is incomplete in the one direction that favours the seller. */
/* what an account's price list carries of their credit, or null with none open and none spent */
function creditSeal(code){
  return creditSealOf(typeof sales!=='undefined'?sales:[], typeof customerRefunds!=='undefined'?customerRefunds:[], code);
}
function creditSealOf(sold,refunds,code){
  const credit=POSITION_ENGINE.creditOf(refunds,code,[]);
  const creditRows=sold.filter(s=>s&&s.customer===code&&!s.cancelled&&+s.credit>0.004)
    .map(s=>({d:s.date||'',p:s.product||'salt',rm:+(+s.credit).toFixed(2)}));
  return credit>0.004||creditRows.length?{credit,creditRows}:null;
}
function stmtRefunds(party,o){
  o=o||{};
  const from=o.from?new Date(o.from):null, to=o.to?new Date(o.to):null;
  return (typeof customerRefunds!=='undefined'?customerRefunds:[])
    .filter(r=>r.party===party)
    .filter(r=>{const d=new Date(r.since);
      if(from&&d<from)return false; if(to&&d>to)return false; return true;})
        /* WHICH KIND OF REFUND. A cancelled paid order is booked as a payable in this same
       list, so the document has to say which it is printing, an overpayment or a cancellation:
       a fixed label would be wrong for one of them. The record carries the cancelled row's rid,
       and the note names it; either says cancelled. */
    .map(r=>({date:r.since,amount:+r.amount,paidOn:r.paidOn||null,
      cancelled:!!((r.rid&&sales.some(s=>s.rid===r.rid&&s.cancelled))||/^cancelled order/.test(r.note||''))}));
}
function stmtDoc(party,rows,o){
  /* LESS, AND BETTER LOOKING. The first cut carried a price-per-unit column and a
     running prose commentary on every line: paid this, collected that, settled together
     with the order of such a date. All of it was true and none of it was wanted. A
     customer opening this wants three things -- WHAT he took, WHEN, and HOW MUCH -- and
     every extra column asks him to work out which ones matter.
     The unit price is gone with the rest. It told him nothing he did not know and it
     made his own rate legible in a single portable document, which is the sort of thing
     that ends up beside another buyer's. Totals say what he paid; the arithmetic behind
     them is his to do if he wants it. */
  /* the book's mark, drawn inline, with its SHAPE as the accessible name. Never the
     product's word: an aria-label naming it would put the word back for exactly the readers who
     cannot see it was taken away, which is the reasoning stmt/page.js states for PSHAPE. The
     drawing and the shape words come from there, so the statement and the site cannot diverge. */
  /* A DATED RECORD IS NOT CORRECTED IN PLACE, which is why an archive gets NO mark. A back-issue
     is rebuilt to say what was issued, and the suite pins that it carries no <svg> at all: that
     rule was written for the QR, whose code would be dead on a past document, and it catches this
     just as well. An issue that footed to one blended figure keeps it, exactly as a sealed issue
     keeps the letterhead it was sent with. The correction is for what is live. */
  const marked=!(o&&o.archive);
  /* F8: his letter in every mark and none under 20 px; an issue's table keeps its mark beside the
     size, and the live document's marks are the system's thumbs (bookRows, below) */
  const markOf=(p,px)=>!marked?'':'<span class="pm">'+psymSvg(p,px||20)
    +'<span class="sr">'+esc(PSHAPE[famOf(p)]||PSHAPE._)+'</span></span>';
  /* EVERY TABLE IN ITS OWN SCROLL BOX: the orders table is
     340px at its narrowest and wider with a long figure, so at a phone's width the whole page scrolled
     sideways; .tblw was in the stylesheet for it and never emitted. An archive is left as it was issued. */
  const box=t=>marked?'<div class="tblw">'+t+'</div>':t;
  const e=esc, n2=v=>Number(v).toLocaleString('en-MY',{maximumFractionDigits:2});
  /* S7 7.3: the live document's lists are Statement lines, read aloud as a table at every width; "units" above one (D11) */
  const lines=!!o.live;
  const units=q=>n2(q)+' '+(+q>1||+q===0?'units':'unit');
  /* the live document's workings say units as its lines do; an issue keeps the words it was sent with */
  const uw=q=>lines?units(q):n2(q)+' unit';
  /* C11: the live document names no product in its prose, the goods being a mark; an issue is as it was sent */
  const goods=lines?'goods':'salt';
  /* HIS ANSWER, "It will be rendered cards in the statement": each mark of the live document is a card, the
     mark a button and its caption under it, the size in words and no shape word, as on the Counter's own cards (mtileSvg) */
  /* the live document is Ambient's own parts, never a salt- class. Its orders and refunds are the system's Table
     (stacked on a phone, every td named by its heading), its marks the system's thumb (the hue by the book's index, the shape named aloud and never
     a product word), its foot a group of settings. An issue (not live) keeps the markup it was sent with. */
  const shapeOf=p=>esc(PSHAPE[famOf(p)]||PSHAPE._);
  /* a variant is drawn as its family's coin (the capsule and its V, Jelly tiny at the top left and 100 at the bottom right), as on the
     Counter; its name is told to a reader after the shape (Capsule Jelly 100,) and never written beside the mark, so the size stands alone */
  const saidOf=p=>shapeOf(p)+(pvarOf(p)?' '+esc(pvarOf(p))+',':'');
  const bookRows=(ps,qOf)=>ps.map(p=>'<li><div class="amb-setting">'+markThumbHtml(p,'md')+'<span class="amb-vh">'+saidOf(p)+'</span><span class="amb-setting__name">'+units(qOf(p))+'</span></div></li>').join('');
  const lineList=(label,heads,rowsHtml,mark)=>'<table class="amb-table amb-table--stack"'+(mark?' data-lines="'+mark+'"':'')+'><caption class="amb-vh">'+label+'</caption><thead><tr>'
    +heads.map((h,i)=>'<th scope="col"'+(i===2?' class="is-num"':'')+'>'+h+'</th>').join('')+'</tr></thead><tbody>'+rowsHtml+'</tbody></table>';
  const chipOf=(word,tone)=>'<span class="amb-chip'+(tone?' amb-chip--'+tone:'')+'"><span class="amb-chip__dot"></span>'+word+'</span>';
  const money=v=>Number(v).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
  /* the live footer's figures are bare, as its lines are */
  const fig=v=>money(v);
  /* the live footer is the settings list's rows, a name at the left and its figure at the right;
     an issue keeps the footer it was sent with. lg is the old row's own class, rc the recipe row's. */
  const trow=(label,val,lg,rc)=>lines
    ?'<li><div class="amb-setting'+(/(^| )big( |$)/.test(lg||'')?' stm-big':'')+'"><span class="amb-setting__name">'+label+'</span>'
      +(val===''?'':'<span class="amb-setting__value'+(/(^| )due( |$)/.test(lg||'')?' amb-neg':'')+'">'+val+'</span>')+'</div></li>'
    :'<div class="tr'+(lg?' '+lg:'')+'"><span>'+label+'</span><span>'+val+'</span></div>';
  const refundOwed=(o.refunds||[]).filter(r=>!r.paidOn).reduce((a,r)=>a+(+r.amount||0),0);
  /* AN UNDATED ROW PRINTS AN EMPTY CELL, NOT "Invalid Date". The book carries undated rows (a
     cancelled order with no action date, an agreed order not yet moved), and formatting one
     as a date would push "Invalid Date" onto a document meant for a customer. The state
     column already says what such a row is; the date cell stays quiet. */
  /* Sep, never en-GB's Sept, except on an archive, which is rebuilt to say what was issued */
  const dLong=d=>{try{const t=new Date(d);if(!d||isNaN(t))return '';return marked?(dayOf(d)||dmy(t)):t.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});}catch(x){return d;}};
  /* NEVER A NAME: the one substitution in this lifted block. The desk-era useName
     option read the laptop's plaintext directory, which never reaches this repo (hard
     rule 2), so the path is removed rather than parameterised: a statement built here
     cannot carry a real name because nothing here holds one. */
  /* THE LIVE STATEMENT NAMES THE ACCOUNT BY ITS USERNAME: a customer's page never shows the desk's roster code, and the username is what they sign
     in with. With none to hand the line is left off rather than filled with the code. An issue keeps the
     code it was issued with, a dated record not being corrected in place. */
  const who=o.live?(o.user||''):codeOf(party);
  const T={qty:0,total:0,paid:0,owed:0,qtyBy:{},toGetBy:{}};
  T.toGet=0;T.kindUnits=0;T.got=0;T.ordered=0;
  /* a GIFT is not a payment. Its in-kind value exists so the salt does not fall out of
     the ledger as shrinkage; counting it here made Paid exceed the total ordered, which
     is the one arithmetic a reader would certainly catch. */
  T.pendQty=0;T.pendVal=0;T.pendN=0;
  T.cxN=0;T.cxPaid=0;T.delivery=0;T.pendDel=0;T.writtenOff=0;T.defaultUncharged=0;
  /* the reward's own share of an order is NAMED on the line, never valued, the cover
     never added in. C1: the order line's total is the goods, and the delivery is its own line under it, so the
     footer adds up as txOwed does; that note said the footer held the delivery, and nothing did. */
  const coverSaid=()=>esc(fill(EN['part.cover'],{},'en'));
  rows.forEach(r=>{
    /* a cancelled order contributes NOTHING: not quantity, not value, not the count of
       orders. Anything else makes the footer disagree with the word "cancelled". */
    /* EXCEPT THE MONEY THEY PAID ON IT, which is real and is theirs. Dropping the row whole
       told a customer who had paid 450 for an order later cancelled that they had paid 450
       less than they had, and said Balance nil beneath a refund still owed to them. Paid is what
       they handed over; the cancelled part is named on its own line, and the refund the engine
       booked is stated as Owed to you rather than left to the Refunds table alone. */
    if(r.cancelled){T.cxN++;T.cxPaid+=r.gift?0:(r.paidCash+r.inKind);T.paid+=r.gift?0:(r.paidCash+r.inKind);return;}
    if(r.pendingOrder){T.pendQty+=r.qty;T.pendVal+=r.total;T.pendDel+=(+r.delivery||0);T.pendN++;}
    /* UNITS OF DIFFERENT BOOKS DO NOT ADD, which is his standing rule and was being broken
       here every time a customer held two. The money still adds, because a figure is a figure
       whatever it bought; only the quantity is kept apart. T.qty stays for the single-book case
       and for every caller that already reads it. */
    T.qtyBy[r.product]=(T.qtyBy[r.product]||0)+r.qty;
    T.qty+=r.qty;T.total+=r.total;T.delivery+=r.gift?0:(+r.delivery||0);T.paid+=r.gift?0:(r.paidCash+r.inKind);T.owed+=r.owed;
    T.writtenOff+=(r.writtenOff||0);T.defaultUncharged+=(r.defaultUncharged||0);
    const tg=(r.toGet>0&&!r.pendingOrder)?r.toGet:0;T.toGet+=tg;T.toGetBy[r.product]=(T.toGetBy[r.product]||0)+tg;T.kindUnits+=r.gift?0:r.inKindUnits;T.got+=r.got;T.ordered+=r.qty;});
  /* the row label has to agree with the walk printed below it. Where the offset went
     against a separate arrangement rather than an unpaid earlier order, calling it an
     "earlier balance" contradicts the explanation three inches further down the page. */
  const noLegDates=new Set((o.recon||[]).filter(R=>R.noLegs).map(R=>R.order.date));
  /* NEWEST FIRST: the statement reads in the inverse order of the
     entry date, so what a customer opens on is what just happened. A row is placed by the date its
     cell shows, the cancelled or agreed date where it has no `date` of its own, so the column
     reads downward without a jump; a row with neither sits last. Same-day rows keep the book's
     order reversed, so the later entry is on top. Only the PRINTED order changes: every total is
     summed off `rows` as before. AN ARCHIVE IS NOT RE-ORDERED, being rebuilt to say what was
     issued, and a dated record is not corrected in place. */
  const rowDay=r=>r.date||(r.cancelled&&r.cancelledOn)||(r.pendingOrder&&r.agreedOn)||'';
  const printed=o.archive?rows:rows.slice().reverse().sort((a,b)=>{
    const da=rowDay(a), db=rowDay(b);
    if(!da||!db)return (!da)-(!db);
    return da<db?1:(da>db?-1:0);
  });
  const body=printed.map(r=>{
    const due=r.owed>0.009;
    const paidLater=!!(o.dates&&r.paidOn&&r.paidOn!==r.date);
    const when=paidLater?'<div class="sub2">paid '+e(dLong(r.paidOn))+'</div>':'';
    /* THE DATE CELL OF AN UNDATED ROW CARRIES THE DATE THE ROW DOES HAVE. A cancelled order, or one agreed and not yet actioned,
       may carry no `date`; printing nothing is honest but leaves an order with NO DATE
       ANYWHERE ON THE ROW, because a pending row's status says only "ordered".
       IT IS MARKED, because a bare date in that column reads as the date the order was
       placed and this is not that: it is when the order was cancelled, or when it was
       agreed. The word travels with the date for exactly that reason.
       AND IT IS NOT PRINTED TWICE. A cancelled row already carries its cancellation date
       under the status word, so where the date has moved into the cell the sub-line goes:
       the same date stated twice in one row invites the reader to look for the difference
       between them. A row that HAS a `date` is untouched, sub-line and all. */
    const moved=!r.date?(r.cancelled&&r.cancelledOn?'cancelled '+e(dLong(r.cancelledOn))
                        :(r.pendingOrder&&r.agreedOn?'agreed '+e(dLong(r.agreedOn)):'')):'';
    /* nor is it goods owed: nothing has been paid for, so nothing is being withheld */
    const owedUnits=r.toGet>0.009&&!r.pendingOrder;
    let stat;
    /* "no charge" and not "goodwill": the same flag covers a gift AND a reseller's
       EARNED reward, and calling an earned reward a gift misdescribes it to the one
       person who knows better. The customer knows which of the two his was. */
    if(r.cancelled)stat='<span class="cx">cancelled</span>'
      +((r.cancelledOn&&!moved)?'<div class="owedunits">'+e(dLong(r.cancelledOn))+'</div>':'')
      +((r.paidCash+r.inKind)>0.009?'<div class="owedunits">'+money(r.paidCash+r.inKind)+' paid, see Refunds</div>':'');
    else if(r.state==='Written off')stat='<span class="cx">written off</span>';
    else if(r.gift)stat='<span class="gift">no charge</span>';
    /* AN AGREED ORDER IS NOT A SETTLED ONE. Nothing has been paid and nothing
       collected, so it is neither a debt nor a closed line. It still belongs on the
       statement, because he agreed to it and will be asked for the money in due course,
       but it must read as what it is: outstanding on BOTH sides, owing nothing yet. */
    else if(r.pendingOrder)stat='<span class="pend">ordered</span>'
      +'<div class="owedunits">to be collected and paid</div>';
    else if(due)stat='<span class="due">'+money(r.owed)+' due</span>';
    else if(owedUnits)stat='<span class="ok">paid in full</span><div class="owedunits">'+n2(r.toGet)+' unit still to collect</div>';
    else stat='<span class="ok">settled</span>';
    /* THE LIVE DOCUMENT'S ROWS ARE THE SYSTEM'S STATEMENT LINES, the same cells in the same
       words, stacked on a phone and a table from about 600px of the list's own width. Only the live document: it is
       read inside the Counter, which carries the recipe, while an issue is a standalone file and keeps its table. */
    if(lines){
      /* a sub-line that is a date or a figure: the Table's own small line (amb-table__sub) */
      const sub=t=>t?'<span class="amb-table__sub">'+t+'</span>':'';
      /* EVERY FULLY PAID ROW SAYS WHEN, under its state word, the same day or later; it was said only when
         the money came on a later day, so a reader could not tell paid the same day from no date known */
      const paidSaid=(o.dates&&r.paidOn)?'paid '+e(dLong(r.paidOn)):'';
      /* the state is a chip, its word and its dot (a debt coloured as a loss, a settled line as a gain, the rest plain) */
      const [word,tone,subs]=r.cancelled?['cancelled','',[(r.cancelledOn&&!moved)?e(dLong(r.cancelledOn)):'',
          (r.paidCash+r.inKind)>0.009?money(r.paidCash+r.inKind)+' paid, see Refunds':'']]
        :r.state==='Written off'?['written off','',[]]
        :r.gift?['no charge','',[]]
        :r.pendingOrder?['ordered','',['to be collected and paid']]
        :due?[money(r.owed)+' due','neg',[]]
        :owedUnits?['paid in full','pos',[paidSaid,units(r.toGet)+' still to collect']]
        :['settled','pos',[paidSaid]];
      const cell=(label,inner,cls)=>'<td data-label="'+label+'"'+(cls?' class="'+cls+'"':'')+'>'+inner+'</td>';
      return '<tr'+(r.cancelled?' class="is-off"':'')
        +(r.date?' data-m="'+e(r.date.slice(0,7))+'" data-d="'+e(r.date)+'"':'')
        +' data-g="'+(+(+r.total||0).toFixed(2))+'" data-dv="'+(+(+r.delivery||0).toFixed(2))+'" data-b="'+bookIx(r.product)+'">'
        +cell('Date',r.date?e(dLong(r.date)):moved)
        +cell('Quantity','<span class="stm-cell"><span class="stm-q">'+markThumbHtml(r.product,'md')+'<span class="amb-vh">'+saidOf(r.product)+'</span><span class="stm-size">'+units(r.qty)+'</span></span>'   /* a variant is its element, told to a reader */
          +sub(r.resale?'on behalf of a friend':'')
          +sub(r.inKindUnits>0.009?units(r.inKindUnits)+' applied '+(noLegDates.has(r.date)?'by agreement':'to an earlier balance'):'')+'</span>')
        +cell('Amount','<span class="stm-cell"><span class="stm-fig">'+(r.gift?'nil':money(r.total))+'</span>'+sub(r.cover?coverSaid():'')
          +sub(r.delivery>0.009?'plus delivery '+money(r.delivery)+tripSaid(r):'')+'</span>','is-num')
        +cell('Status','<span class="stm-cell">'+chipOf(word,tone)+subs.map(sub).join('')+'</span>')+'</tr>';
    }
    /* NOTHING A CUSTOMER SEES IS BOUND TO A MONTH. The
       document carries every order from the start, and the page filters it, so the month each row
       belongs to travels with the row. An undated row belongs to no month and is always shown. */
    return '<tr'+(r.date?' data-m="'+e(r.date.slice(0,7))+'"':'')+'>'
      +'<td class="l dt">'+(r.date?e(dLong(r.date)):(moved?'<span class="nodt">'+moved+'</span>':''))+when+'</td>'
      /* THE MARK SITS WITH THE QUANTITY, because the quantity is what the book qualifies:
         five unit of one thing and five of another are not ten. It is drawn, never named, and it
         is drawn on EVERY row rather than only where two books meet, so a row means the same
         thing on every document. A book with no mark of its own draws the Ring, which is the
         site's own fallback and reads as an omission rather than as a fault. */
      +'<td class="q'+(r.cancelled?' cxr':'')+'">'+markOf(r.product)+n2(r.qty)+'<span class="u">unit</span>'
        /* the line reads on behalf of a friend, not for
           resale. The row is the same row and books the same way; what changes is the word the
           customer reads, which is theirs rather than the trade's. */
        +(r.resale?'<div class="sub2">on behalf of a friend</div>':'')
        +(r.inKindUnits>0.009?'<div class="sub2">'+n2(r.inKindUnits)+' unit applied '
          +(noLegDates.has(r.date)?'by agreement':'to an earlier balance')+'</div>':'')
        +'</td>'
      +'<td class="amt'+(r.cancelled?' cxr':'')+'">'+(r.gift?'<span class="nilamt">nil</span>':money(r.total))
        +(r.cover?'<div class="sub2">'+coverSaid()+'</div>':'')
        +(r.delivery>0.009?'<div class="sub2">plus delivery '+money(r.delivery)+tripSaid(r)+'</div>':'')+'</td>'
      +'<td class="r">'+stat+'</td></tr>';
  }).join('');
  return ['<!DOCTYPE html>','<html lang="en" class="amb" data-mood="slate"><head><meta charset="utf-8">',
   '<meta name="viewport" content="width=device-width,initial-scale=1">',
   '<meta name="robots" content="noindex,nofollow">','<meta name="color-scheme" content="light dark">',
   '<title>Statement of account</title>','<style>',
   /* THE STATEMENT IN AMBIENT. The stylesheet is one shared string built on Ambient's own tokens
      (design/ambient/), so a retune of the system reaches the statement and the review sheet
      with nothing to keep in step by hand. See tools/stmt-style.mjs, including why the state
      colours are read from the customer side here and not the desk s. */
   statementCss(),
   '</style></head><body><div class="w">',
   /* the name Salt Command appears nowhere a customer can
      see, and this letterhead was the last place it did. It was kept deliberately until now
      because changing it rewrites every archive; his instruction outranks that. A statement with
      no brand carries no eyebrow at all rather than an empty line. The issues already sealed keep
      the letterhead they were issued with, because a dated record is not corrected in place. */
   o.brand ? '<p class="eyebrow">'+e(o.brand)+'</p>' : '',
   /* inside the Counter the place is the page's h1 and its header names the username, so the live
      document's title is an h2 and it names the account no second time; an issue is a page of its own */
   o.live?'<h2 class="amb-section">Statement of account</h2>':'<h1>Statement of account</h1>',
   /* the period line has to survive the reader checking it against the rows. Once a
      pending order can sit outside the window, a statement headed to a date can carry
      a line dated after that, and saying nothing about that is the sort of small
      contradiction that costs more trust than the figure it hides. */
   /* A BACK-ISSUE MUST NOT CLAIM A CUT-OFF IT DOES NOT HONOUR. The book stores
      CURRENT state with an amendment trail, not a snapshot, so a back-dated run filters rows by
      their ORDER date and then shows each one as it stands TODAY. A heading reading "to" a
      date could then sit over a payment or a cancellation dated after it, and a statement
      headed to one date carrying a line dated after it is the small contradiction that costs
      more trust than the figure it hides. Reconstructing the true position as at a past date
      would need an event-sourced book, which this is not, so the archive states what it
      actually is instead. */
   /* A LIVE STATEMENT SAYS IT IS ONE. It is written again by
      the deploy after every fold, so it covers every entry from the start to the moment it was
      written, and the moment is printed to the minute so a reader can tell two of them apart. */
   (o.live
     /* one sentence, the moment first */
     ? '<p class="amb-basis">Live statement &middot; as at '+e(o.issued)+'</p>'
     : '<p class="meta">Issued '+e(o.issued)+
     (o.archive
       ? ' &middot; every order placed up to '+e(dLong(o.to))+', shown as the account stands today'
       : (o.from||o.to?' &middot; '+e(o.from?dLong(o.from):'from the beginning')+' to '+e(o.to?dLong(o.to):'today')
         +(T.pendN&&rows.some(r=>r.pendingOrder&&o.to&&new Date(r.date)>new Date(o.to))
            ?', plus any order agreed and not yet actioned':''):''))+'</p>'),
   who&&!o.live?'<p class="whol gap1">Account</p>':'',
   who&&!o.live?'<div class="who">'+e(who)+'</div>':'',
   o.live?'':'<div class="rule"></div>',
   rows.length?(lines?lineList('Your orders',['Date','Quantity','Amount','Status'],body,'orders')
     :box('<table><thead><tr><th class="l">Date</th><th>Quantity</th><th>Amount</th><th class="r">Status</th></tr></thead>'
     +'<tbody>'+body+'</tbody></table>'))
     :'<p class="'+(o.live?'amb-basis':'meta')+'">'+(o.live?'No orders yet.':'No orders in this period.')+'</p>',
   ((o.refunds||[]).length&&lines?'<h3 class="amb-section">Refunds</h3>'
     +lineList('Refunds',['Date','Reason','Amount','Status'],o.refunds.slice().reverse().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).map(r=>
       '<tr'+(r.date?' data-m="'+e(String(r.date).slice(0,7))+'"':'')+'><td data-label="Date">'+e(dLong(r.date))+'</td>'
       +'<td data-label="Reason">'+(r.cancelled?'Cancelled order, money returned to you':'Overpayment returned to you')+'</td>'
       +'<td data-label="Amount" class="is-num">'+money(r.amount)+'</td>'
       +'<td data-label="Status">'+(r.paidOn?chipOf('paid '+e(dLong(r.paidOn)),'pos'):chipOf('owed to you',''))+'</td></tr>').join('')):''),
   ((o.refunds||[]).length&&!lines?'<p class="whol gap2">Refunds</p>'
     +box('<table class="rft"><thead><tr><th class="l">Date</th><th class="l">Reason</th><th>Amount</th><th class="r">Status</th></tr></thead><tbody>'
     +(o.archive?o.refunds:o.refunds.slice().reverse().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))).map(r=>'<tr><td class="l dt">'+e(dLong(r.date))+'</td>'
       +'<td class="l rsn">'+(r.cancelled?'Cancelled order, money returned to you':'Overpayment returned to you')+'</td>'
       +'<td class="amt">'+money(r.amount)+'</td>'
       +'<td class="r">'+(r.paidOn?'<span class="ok">paid '+e(dLong(r.paidOn))+'</span>'
                                  :'<span class="due">owed to you</span>')+'</td></tr>').join('')
     +'</tbody></table>'):''),
   lines?'<div class="amb-settings tot"><ul class="amb-settings__list">':'<div class="tot">',
   /* the count must match what was actually totalled, or the footer says three orders
      over a figure covering two, which is the first thing a careful reader checks */
   (lines?trow((rows.length-T.cxN)+' order'+((rows.length-T.cxN)===1?'':'s')+(!marked?', '+n2(T.qty)+' unit':''),fig(T.total))
     +(marked?bookRows(bookOrder(Object.keys(T.qtyBy)),p=>T.qtyBy[p]):'')
     +(T.cxN?trow(T.cxN+' cancelled, not counted','','sub'):'')
   :'<div class="tr"><span>'+(rows.length-T.cxN)+' order'+((rows.length-T.cxN)===1?'':'s')
     /* one figure a book, marked, and never one figure over two books. Where the account
        holds a single book it is one figure with its mark in front.
        SALT LEADS, the owner's standing rule: the books come out in the BOOK's own PROD_ORDER
        and not alphabetically, which would put oil first. A book the order does not name sorts
        last rather than being dropped. */
     +(!marked?', '+n2(T.qty)+' unit'
        : ', '+bookOrder(Object.keys(T.qtyBy)).map(p=>markOf(p)+n2(T.qtyBy[p])+' unit').join(' &middot; '))
     +(T.cxN?'<span class="cxn"> &middot; '+T.cxN+' cancelled, not counted</span>':'')
     +'</span><span>'+fig(T.total)+'</span></div>'),
   /* C1: the delivery charged, between the goods and what was paid, on the live document; an issue is as it was sent */
   (lines&&T.delivery>0.009?trow('Delivery',fig(T.delivery)):''),
   trow('Paid',fig(T.paid)),
   (T.writtenOff>0.009?trow('Written off',fig(T.writtenOff)):''),
   (T.defaultUncharged>0.009?trow('Not handed over on written-off orders',fig(T.defaultUncharged),''):''),
   (T.cxPaid>0.009?trow('of which on cancelled orders',fig(T.cxPaid),'sub'):''),
   /* say plainly which part of the total has not happened yet, so the ordered figure
      and the paid figure can be reconciled without him having to ask why they differ */
   (T.pendN?trow('of which not yet collected or paid',fig(T.pendVal+(lines?T.pendDel:0)),'sub'):''),
   trow(T.owed>0.009?'Outstanding':'Balance',T.owed>0.009?fig(T.owed):'nil','big'+(T.owed>0.009?' due':' clear')),
   (refundOwed>0.009?trow('Owed to you',fig(refundOwed),'big'):''),
   lines?'</ul></div>':'</div>',
   /* GOODS OWED GET THEIR OWN BLOCK. A statement whose only large figure is money can
      read as though nothing else is outstanding, which is exactly the misreading a
      dispute about undelivered salt would turn on. */
   /* ONE LINE A BOOK, marked, and never a sum over two: two of one book and one and a half of
      another are not three and a half of anything. An archive keeps the one figure it was
      issued with. */
   (T.toGet>0.009&&lines?'<div class="amb-settings owed"><h3 class="amb-settings__head">Still to collect</h3><ul class="amb-settings__list">'
     +bookRows(bookOrder(Object.keys(T.toGetBy).filter(p=>T.toGetBy[p]>0.009)),p=>T.toGetBy[p])+'</ul></div>'
   :T.toGet>0.009?'<div class="owed"><p class="owedl">Still to collect</p>'
     +(!marked ? '<p class="owedv">'+n2(T.toGet)+' <span>unit</span></p>'
       : bookOrder(Object.keys(T.toGetBy).filter(p=>T.toGetBy[p]>0.009))
           .map(p=>'<p class="owedv">'+markOf(p,20)+n2(T.toGetBy[p])+' <span>unit</span></p>').join(''))
     +'</div>':''),
   /* THE WORKINGS, step by step, so nothing has to be taken on trust */
   (o.recon||[]).map(R=>{
     let st=0;
     const step=(t,b)=>'<div class="stp"><div class="stpn">'+(++st)+'</div><div class="stpb">'
       +'<p class="stpt">'+t+'</p>'+(b?'<p class="stpd">'+b+'</p>':'')+'</div></div>';
     const legRows=R.legs.map(l=>'<tr><td class="l">'+e(dLong(l.date))+'</td><td>'+uw(l.qty)+'</td>'
       +'<td>'+fig(l.billed)+'</td><td>'+fig(l.paid)+'</td>'
       +'<td class="r"><b class="short">'+fig(l.short)+'</b></td></tr>').join('');
     /* THE PAYMENT LIST IS A NARRATIVE BESIDE THE FIGURE, NEVER ITS SOURCE. The dated list is
        read off the amend trail, and a Correction can set the row's cash directly while the
        trail stays as it was written, so the steps can add up to money the order never carried:
        s018 holds cash 710 after its audit with steps of 650 and 200 beside it. The dated list is
        printed only when it sums to what the row says was paid; otherwise the row's figure alone. */
     const stepSum=+R.payments.reduce((a,x)=>a+x.rm,0).toFixed(2);
     const pays=(R.payments.length&&Math.abs(stepSum-R.order.paid)<=0.009)?R.payments.map(x=>fig(x.rm)+' on '+e(dLong(x.date))).join(', ')
                              :fig(R.order.paid);
     /* once the salt has gone out the reconciliation is no longer a claim but a record,
        and titling it "how the 0 unit is arrived at" would be nonsense. It is kept
        either way, because the proof is worth more after a dispute than during one. */
     /* the plain-language version, used when there are no earlier orders to show.
        It states only what he already knows: what he ordered, what he paid, what he
        took and what was held back by agreement. It does not name the arrangement the
        salt went against, because a statement is not the place to restate a private
        settlement, and it invites the question instead. */
     /* the live document's workings in the system's parts, the same sentences and figures: steps as short paragraphs under a heading,
        a table as the Table, a walk of figures as a group of settings */
     if(lines){
       const calc=rs=>'<div class="amb-settings"><ul class="amb-settings__list">'+rs.map(([k,v,big])=>'<li><div class="amb-setting'+(big?' stm-big':'')+'"><span class="amb-setting__name">'+k
         +'</span><span class="amb-setting__value">'+v+'</span></div></li>').join('')+'</ul></div>';
       const prose=(t,b)=>'<div class="amb-prose"><p><strong>'+(++st)+'. '+t+'</strong></p>'+(b?'<p>'+b+'</p>':'')+'</div>';
       const walk=(gone,less)=>calc([['Bought',uw(R.order.qty)],[less,'&minus; '+uw(gone)],['Deliverable',uw(R.deliverable)],['Less already collected','&minus; '+uw(R.collected)],
         [R.owed>0.009?'Still to collect':'Collected in full, nothing outstanding',uw(R.owed),1]]);
       if(R.noLegs){
         const gone=R.unitsOff;
         return '<div class="amb-stack"><h3 class="amb-section">How your '+e(dLong(R.order.date))+' order was settled</h3>'
           +prose('The order was paid in full.',uw(R.order.qty)+' at '+fig(R.order.total/R.order.qty)+' a unit is '+fig(R.order.total)+', received as '+pays+'.')
           +prose('Part of it was not handed over, by agreement.','<b>'+uw(gone)+'</b> of that order was held back and applied to a separate '
             +'arrangement between us, rather than being collected or refunded. No money changed hands on it.')
           +prose(R.owed>0.009?'So the '+goods+' still due to you are what is left.':'So the balance of the order was collected in full.','')
           +walk(gone,'Less applied by agreement')
           +'<p class="amb-basis">If your own record of that arrangement differs from this, say so and it will be gone through line by line.</p></div>';
       }
       const th=(h,n)=>'<th scope="col"'+(n?' class="is-num"':'')+'>'+h+'</th>';
       return '<div class="amb-stack"><h3 class="amb-section">'+(R.owed>0.009?'How the '+uw(R.owed)+' '+(+R.owed>1?'are':'is')+' arrived at':'How your '+e(dLong(R.order.date))+' order was settled')+'</h3>'
         +prose('Earlier orders were not paid in full.','')
         +'<table class="amb-table amb-table--stack"><caption class="amb-vh">Earlier orders</caption><thead><tr>'+th('Order')+th('Quantity',1)+th('Billed',1)+th('Paid in cash',1)+th('Short',1)+'</tr></thead><tbody>'
         +R.legs.map(l=>'<tr><td data-label="Order">'+e(dLong(l.date))+'</td><td data-label="Quantity" class="is-num">'+uw(l.qty)+'</td><td data-label="Billed" class="is-num">'+fig(l.billed)
           +'</td><td data-label="Paid in cash" class="is-num">'+fig(l.paid)+'</td><td data-label="Short" class="is-num">'+fig(l.short)+'</td></tr>').join('')
         +'</tbody><tfoot><tr><th scope="row">Carried forward</th><td data-label="Quantity"></td><td data-label="Billed"></td><td data-label="Paid in cash"></td><td data-label="Short" class="is-num">'+fig(R.shortTot)+'</td></tr></tfoot></table>'
         +prose('That '+fig(R.shortTot)+' was settled out of your order of '+e(dLong(R.order.date))+', in '+goods+' rather than cash.',
           fig(R.shortTot)+' at '+fig(R.rate)+' a unit is <b>'+uw(R.unitsOff)+'</b>, withheld from that order by agreement. No money changed hands and those goods stayed on the shelf.')
         +prose('The '+e(dLong(R.order.date))+' order itself is paid in full.',uw(R.order.qty)+' at '+fig(R.order.total/R.order.qty)+' a unit is '+fig(R.order.total)+', received as '+pays+'.')
         +prose(R.owed>0.009?'So the '+goods+' due to you are what you bought, less what settled the balance, less what you have taken.'
           :'So the '+goods+' due to you were what you bought, less what settled the balance, less what you had already taken. All of it has since been handed over.','')
         +walk(R.unitsOff,'Less applied to the '+fig(R.shortTot)+' balance')
         +'<p class="amb-basis">'+R.legs.map(l=>e(dLong(l.date))).join(' and ')+' show as settled at the top of this statement because that balance was cleared '
         +'here, in '+goods+', rather than in cash. Nothing about them is still owed in money.</p></div>';
     }
     if(R.noLegs){
       const gone=R.unitsOff, took=R.collected;
       return '<div class="rec"><p class="recl">How your '+e(dLong(R.order.date))+' order was settled</p>'
         +step('The order was paid in full.',
               uw(R.order.qty)+' at '+fig(R.order.total/R.order.qty)+' a unit is '
               +fig(R.order.total)+', received as '+pays+'.')
         +step('Part of it was not handed over, by agreement.',
               '<b>'+uw(gone)+'</b> of that order was held back and applied to a separate '
               +'arrangement between us, rather than being collected or refunded. No money '
               +'changed hands on it.')
         +step(R.owed>0.009?'So the '+goods+' still due to you '+(lines?'are':'is')+' what is left.'
                           :'So the balance of the order was collected in full.',
               box('<table class="mini calc"><tbody>'
               +'<tr><td class="l">Bought</td><td class="r">'+uw(R.order.qty)+'</td></tr>'
               +'<tr><td class="l">Less applied by agreement</td><td class="r">&minus; '+uw(gone)+'</td></tr>'
               +'<tr class="sub"><td class="l">Deliverable</td><td class="r">'+uw(R.deliverable)+'</td></tr>'
               +'<tr><td class="l">Less already collected</td><td class="r">&minus; '+uw(took)+'</td></tr>'
               +'<tr class="tot"><td class="l">'+(R.owed>0.009?'Still to collect':'Collected in full, nothing outstanding')
               +'</td><td class="r">'+uw(R.owed)+'</td></tr>'
               +'</tbody></table>'))
         +'<p class="recn">If your own record of that arrangement differs from this, say so '
         +'and it will be gone through line by line.</p></div>';
     }
     return '<div class="rec"><p class="recl">'+(R.owed>0.009
        ?'How the '+uw(R.owed)+' '+(lines&&+R.owed>1?'are':'is')+' arrived at'
        :'How your '+e(dLong(R.order.date))+' order was settled')+'</p>'
       +step('Earlier orders were not paid in full.',
             box('<table class="mini"><thead><tr><th class="l">Order</th><th>Quantity</th><th>Billed</th><th>Paid in cash</th><th class="r">Short</th></tr></thead><tbody>'
             +legRows+'<tr class="tot"><td class="l" colspan="4">Carried forward</td><td class="r"><b class="short">'
             +fig(R.shortTot)+'</b></td></tr></tbody></table>'))
       +step('That '+fig(R.shortTot)+' was settled out of your order of '+e(dLong(R.order.date))+', in '+goods+' rather than cash.',
             fig(R.shortTot)+' at '+fig(R.rate)+' a unit is <b>'+uw(R.unitsOff)+'</b>, withheld from that order by agreement. No money changed hands and '+(lines?'those goods':'that salt')+' stayed on the shelf.')
       +step('The '+e(dLong(R.order.date))+' order itself is paid in full.',
             uw(R.order.qty)+' at '+fig(R.order.total/R.order.qty)+' a unit is '+fig(R.order.total)+', received as '+pays+'.')
       +step(R.owed>0.009
             ?'So the '+goods+' due to you '+(lines?'are':'is')+' what you bought, less what settled the balance, less what you have taken.'
             :'So the '+goods+' due to you '+(lines?'were':'was')+' what you bought, less what settled the balance, less what you had already taken. All of it has since been handed over.',
             box('<table class="mini calc"><tbody>'
             +'<tr><td class="l">Bought</td><td class="r">'+uw(R.order.qty)+'</td></tr>'
             +'<tr><td class="l">Less applied to the '+fig(R.shortTot)+' balance</td><td class="r">&minus; '+uw(R.unitsOff)+'</td></tr>'
             +'<tr class="sub"><td class="l">Deliverable</td><td class="r">'+uw(R.deliverable)+'</td></tr>'
             +'<tr><td class="l">Less already collected</td><td class="r">&minus; '+uw(R.collected)+'</td></tr>'
             +'<tr class="tot"><td class="l">'+(R.owed>0.009?'Still to collect':'Collected in full, nothing outstanding')+'</td><td class="r">'+uw(R.owed)+'</td></tr>'
             +'</tbody></table>'))
       /* the one contradiction a careful reader would otherwise find, answered before he
          finds it: those orders read as settled above yet show short here */
       +'<p class="recn">'+R.legs.map(l=>e(dLong(l.date))).join(' and ')
       +' show as settled at the top of this statement because that balance was cleared '
       +'here, in '+goods+', rather than in cash. Nothing about them is still owed in money.</p>'
       +'</div>';}).join(''),
   (o.live
     ? '<p class="amb-basis">Amounts from our records at the time shown; tell us if anything differs.</p>'
     : '<p class="note">This statement covers your own orders only, taken from the seller&rsquo;s records as at the issue date. If anything differs from your own, say so and it will be checked.</p>'),
   '</div></body></html>'].join('\n');
}
/** A moment in Kuala Lumpur as "DD Mon YYYY", and with `time` "DD Mon YYYY, HH:MM". */
function klShort(at, time) {
  const p = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuala_Lumpur', day: '2-digit', month: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at).forEach((x) => { p[x.type] = x.value; });
  return p.day + ' ' + MON3[+p.month - 1] + ' ' + p.year + (time ? ', ' + p.hour + ':' + p.minute : '');
}
const longDate = iso => dayOf(iso) || dmy(new Date(iso + 'T00:00:00'));
/* THE BODY OF A DOCUMENT, without its QR block: what an envelope carries. A reader who reached
   the page by scanning the code is already where the code points, so printing it back at him
   is furniture; encrypting it as well quadrupled the ciphertext for a picture nobody on that
   page can use. */
const docBody = html => {
  const m = html.match(/<div class="w">([\s\S]*?)<\/div><\/body>/);
  return m ? m[1].replace(/<div class="qrb">[\s\S]*?<\/p><\/div>\s*/, '') : null;
};
/* ---- WHAT AN ACCOUNT STANDS AT, AND THE ONE WORD FOR IT --------------------------------
   The review sheet and the master account need the same two
   figures for the same accounts. One rule, three readers: the review sheet, the send sheet and
   the publish. A cancelled order is not an order for counting, so it is out of n and out of
   the money, and PENDING IS ITS OWN WORD: an agreed order nobody has acted on is the line most
   likely to need chasing, not a quiet 'clear'. */
function accountTotals(rows, refunds) {
  const t = { n: rows.filter(r => !r.cancelled).length, qty: 0, total: 0, delivery: 0, paid: 0, owed: 0, toGet: 0, pend: 0, cx: 0 };
  t.refund = (refunds || []).filter(r => !r.paidOn).reduce((a, r) => a + (+r.amount || 0), 0);   // what is owed TO them
  rows.forEach(r => {
    if (r.cancelled) { t.cx++; t.paid += r.gift ? 0 : (r.paidCash + r.inKind); return; }
    t.qty += r.qty; t.total += r.total; t.paid += r.gift ? 0 : (r.paidCash + r.inKind);
    t.delivery += r.gift ? 0 : (+r.delivery || 0);   // C1: the goods, then the delivery, then what was paid
    t.owed += r.owed;
    t.toGet += (r.toGet > 0 && !r.pendingOrder) ? r.toGet : 0;
    t.pend += r.pendingOrder ? r.total : 0;
  });
  return t;
}
const reviewFlag = t => t.owed > 0.009 ? 'owes' : (t.toGet > 0.009 ? 'goods' : (t.refund > 0.009 ? 'refund' : (t.pend > 0.009 ? 'pend' : 'clear')));
/* the day in Kuala Lumpur, which is the window every live reading is taken to */
const klToday = now => (now instanceof Date ? now : new Date(now || Date.now()))
  .toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });
/* one party's position to a day, read exactly as their statement reads it */
function partyTotals(party, to) {
  const o = { from: null, to, completed: true, open: true, pending: true, dates: true };
  const rows = stmtRows(party, o);
  return accountTotals(rows, stmtRefunds(party, o));
}
/* the same over another book, the lists swapped and put back as liveFor does,
   for the parity check that pins the engine's accountStanding to this reading; nothing here publishes */
function partyTotalsFor(other, party, to) {
  const was = [sales, customerRefunds];
  sales = (other && other.sales) || []; customerRefunds = (other && other.customerRefunds) || [];
  try { return partyTotals(party, to); } finally { [sales, customerRefunds] = was; }
}

/* ---- WHAT IS TO PAY NOW, WHAT IS OVERDUE AND WHAT IS COMING UP ----
   The engine's own readings, so the customer reads what his Order book reads and the site prices
   nothing. TO PAY NOW is the desk's receivable, `txAdvance`: goods handed over and not paid for.
   COMING UP is `txPendRM`: an order agreed and not handed over, with money still to pay on it. A
   gift counts in none of them, owing nothing on the statement, and nor does a written-off sale,
   which the desk's own readings of what is owed leave out, or a row the statement's own window has
   not reached.
   HIS INSTRUCTION, IN PLACE OF D9'S TERM (ten days from the order date, and a hold only
   over 100): an order is due when it is ready, OVERDUE IS COUNTED FROM THE DAY THE GOODS WERE
   COLLECTED OR DELIVERED, and past three days the customer cannot order anything else, whatever the
   amount. So a part carries `since`, the engine's `txUnpaidSince` (the handover of the goods still
   unpaid), and `due`, the last day it can be paid with ordering kept open, `since` plus the term;
   it is `late`, and in OVERDUE, once that day has passed. An undated part is never late.
   THE TERM IS THE DESK'S `RULES.holdDays`, READ OUT OF THE MASTER rather than restated, for the
   reason siteBaseUrl reads wrangler.stmt.jsonc: two copies of a due date drift in silence. */
const dayPlus = (d, n) => new Date(new Date(d).getTime() + n * 864e5).toISOString().slice(0, 10);
function payDue(party, day) {
  const term = holdTerm(), E = POSITION_ENGINE, now = [], coming = [];
  const sum = a => +a.reduce((t, x) => t + x.rm, 0).toFixed(2);
  /* the statement's own window (stmtRows): a row not Pending and dated after the day is not on it yet */
  const onIt = s => txStat(s).order === 'Pending' || !(new Date(s.date) > new Date(day));
  /* the day the goods were collected, txDates' own reading taken on the part handed over so far:
     txDates names no day until the whole order has gone, and a part is often a handover in stages */
  const gotOn = s => txDates(Object.assign({}, s, { qty: E.txEffDeliv(s) })).dOn || null;
  sales.filter(s => E.ownsCode(party, s.customer) && !s.goodwill && !s.defaulted && onIt(s)).forEach(s => {
    const product = s.product || "salt", resale = s.customer !== party;
    /* the reward's own share travels as a FLAG, never
       coverRM, and on ONE part only, the handed-over part when there is one, else the part still coming. A part-delivered
       covered sale carried it on both before, and Home said it twice. rm and whole are still what is owed, the engine's own. */
    const hasCover = +s.coverUnits > 0 && +s.coverRM > 0;
    const rm = +E.txAdvance(s).toFixed(2);
    const nowPart = rm > 0.009;
    if (nowPart) {
      const since = E.txUnpaidSince(s), due = since ? dayPlus(since, term) : null;
      /* HIS INSTRUCTION (pay terms V2): TO PAY NOW READS LIKE AN INVOICE, so a part carries its line, sealed
         here because the site prices nothing: the goods and the delivery on the units handed over, what is paid, and the
         rate, with goods + deliv - less = rm to 2 places. The engine spreads the delivery over the units (txPrice), so the
         worth of the units handed over is rm plus what is paid; the goods are those units at the row's rate, and the
         delivery is the rest of that worth. A row with no delivery charge has none, whatever the rounding. What is paid is
         the engine's txPaid, cash and in kind, both on the statement already; a reward's cover is not in it. */
      const less = +E.txPaid(s).toFixed(2), worth = +(rm + less).toFixed(2), goodsAll = +E.txGoods(s);
      const goods = +s.delivery > 0 && s.qty > 0 ? Math.min(worth, +((+(s.deliveredQty || 0)) * goodsAll / s.qty).toFixed(2)) : worth;
      now.push(Object.assign({ date: s.date || null, since, due, late: !!due && day > due, rm, whole: +txOwed(s).toFixed(2),
        product, qty: s.qty, got: +(s.deliveredQty || 0), gotOn: gotOn(s), resale,
        goods, deliv: +(worth - goods).toFixed(2), less, rate: s.qty > 0 ? +(goodsAll / s.qty).toFixed(2) : 0 }, hasCover ? { cover: 1 } : {}));
    }
    const toPay = +E.txPendRM(s).toFixed(2);
    if (toPay > 0.009) coming.push(Object.assign({ date: s.date || s.agreedOn || null, rm: toPay, product, qty: s.qty,
      toCome: +(s.qty - E.txEffDeliv(s)).toFixed(4), resale }, (hasCover && !nowPart) ? { cover: 1 } : {}));
  });
  const k = d => d || "9999";   /* an undated part sorts last */
  now.sort((a, b) => k(a.due).localeCompare(k(b.due)));
  coming.sort((a, b) => k(a.date).localeCompare(k(b.date)));
  const late = now.filter(x => x.late);
  const st = stageDays();
  return { term, ...(st.hide != null ? { hide: st.hide } : {}), ...(st.lock != null ? { lock: st.lock } : {}),
    ...(st.window != null ? { window: st.window } : {}),   /* V5c: for the page's words on paying late */
    now: { rm: sum(now), due: (now.find(x => x.due) || {}).due || null, parts: now },
    overdue: { rm: sum(late), parts: late }, coming: { rm: sum(coming), parts: coming } };
}

/* ---- the live statement ------------------------------------------------------------
   EVERY ENTRY FROM THE START TO NOW. The same rows, the same
   document and the same laws as an issue, with no cut-off: whatever the book holds when it is
   written. It is written by the deploy after every fold, so it changes as the book does, and
   its heading says so to the minute in Kuala Lumpur time. It is not written to disk anywhere
   and never has a QR: the QR on the issued statement already opens it. */
function liveStatement(party, now, user) {
  const at = now instanceof Date ? now : new Date(now || Date.now());
  const kl = klShort(at, true);
  const today = at.toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });
  const o = { from: null, to: today, completed: true, open: true, pending: true,
              dates: true, brand: null, issued: kl.replace(',', ''), live: true, user: user || null };
  const rows = stmtRows(party, o);
  o.refunds = stmtRefunds(party, o);
  o.recon = stmtRecon(party, rows).filter(R => rows.some(x => x.date === R.order.date));
  if (!rows.length && !o.refunds.length) return null;
  /* `owed`: what the account owes today, the same figure the
     document's own footer and the owner's Review read, so the page can hold ordering back while it
     is over the line. It is SEALED with the document, never written beside the record in the clear:
     a figure owed is a fact about the book, and nothing about the book goes into the store unsealed. */
  const owed = +accountTotals(rows, o.refunds).owed.toFixed(2);
  /* S6: and beside it what is to pay now, overdue and coming up, sealed the same way */
  return { at: at.toISOString(), body: docBody(stmtDoc(party, rows, o)), owed, pay: payDue(party, today) };
}

/* THE TEST ACCOUNT'S LIVE DOCUMENT (his instruction that it show every feature): the same renderer over an
   INVENTED book (tools/testfix.mjs), so its statement, owed and pay are what a real account's would be. The book's two
   lists are swapped for the call and put back whatever happens; nothing here is asynchronous, so no other reading can
   come between. The real book is never written and never read with the invented rows in it. */
function liveFor(invented, party, now, user) {
  const was = [sales, customerRefunds];
  sales = (invented && invented.sales) || []; customerRefunds = (invented && invented.customerRefunds) || [];
  try { return liveStatement(party, now, user); } finally { [sales, customerRefunds] = was; }
}
return { bookOrder, esc, dmy, dayOf, klShort, longDate, stmtRows, stmtRecon, stmtRefunds, stmtDoc, creditSeal, creditSealOf, docBody, accountTotals, reviewFlag, klToday, partyTotals, partyTotalsFor, payDue, liveStatement, liveFor };
}
