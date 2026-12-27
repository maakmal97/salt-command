/* test/vendor-fixtures.mjs: THE VENDORS' READINGS AS SALT ADMIN IS GIVEN THEM, invented.
 * Six vendors in every state the list draws (a lot late, money to pay, goods on the way, on order, last lot, quiet, none yet), their pages (src/maker-inputs.js vendorReading's shape, the header comment above vendorList),
 * and the list's compare. Every code, figure and word is invented: a code is a roster code, no name or place is in any of it. test/maker-act.mjs answers the two routes from here, so every
 * section that draws Salt Admin draws a Vendors place with something in it, and test/vendors-place.mjs reads the same data back. */
export const V_TODAY = "2026-12-05";
const lot = (o) => ({ rid: null, draft: null, party: o.code, book: "salt", date: "2026-11-01", qty: 10, total: 100, freight: 0, cash: 0, recv: 0, oweRM: 0, oweUnits: 0, expectedOn: null, receivedOn: null, rate: null, lead: null,
  short: 0, onTime: null, closedOn: null, stage: "open", word: "Ordered", waiting: false, ...o });
const row = (o) => ({ books: [], state: "watch", toPay: 0, onWay: 0, onOrder: 0, owedBack: 0, open: 0, done: 0, ended: 0, late: 0, waiting: 0, lastBought: null, quiet: null, alsoCustomer: false, ...o });
export const VENDOR_LIST = {
  version: 7, today: V_TODAY,
  vendors: [
    row({ code: "SD5-NOR", books: ["salt"], state: "now", onOrder: 150, open: 1, late: 1, lastBought: "2026-11-10", quiet: 25 }),
    row({ code: "SP2-LUM", books: ["oil", "gas"], state: "now", toPay: 152, onOrder: 480, open: 2, done: 17, lastBought: "2026-11-22", quiet: 13 }),
    row({ code: "CX1-ZED", books: ["rice", "candy"], state: "soon", onOrder: 900, open: 1, lastBought: "2026-11-22", quiet: 13, alsoCustomer: true }),
    row({ code: "SM3-RIV", books: ["oil", "candy", "rice"], state: "soon", onWay: 650, open: 1, done: 5, lastBought: "2026-11-30", quiet: 5 }),
    row({ code: "SA1-KOV", books: ["salt"], done: 32, lastBought: "2026-11-18", quiet: 17 }),
    row({ code: "SF4-DAL", books: ["salt"], done: 2, lastBought: "2026-07-08", quiet: 150 }),
    row({ code: "SZ9-NEW" })
  ],
  lots: [
    lot({ rid: "p070", code: "SD5-NOR", qty: 12.5, total: 150, oweUnits: 12.5, expectedOn: "2026-11-24", stage: "todo", word: "Late" }),
    lot({ rid: "p071", code: "SP2-LUM", book: "oil", qty: 50, total: 380, freight: 6, oweRM: 152, cash: 228, recv: 20, oweUnits: 30, stage: "todo", word: "Goods received, unpaid", date: "2026-11-22" })
  ],
  compare: {
    salt: [
      { code: "SA1-KOV", rateNow: 53, rateMedian: 52, lots: 32, units: 1280, lead: 0, leadOf: 30, onTime: 29, timed: 30, last: "2026-11-18" },
      { code: "SF4-DAL", rateNow: 64, rateMedian: 62, lots: 2, units: 37, lead: 1, leadOf: 2, onTime: 2, timed: 2, last: "2026-07-08" }
    ],
    /* Compare lists only vendors who have landed a lot (Part 2: vendorList keeps a vendor with a landed lot), so SD5-NOR, whose one lot is still on order, is on the list and not here (review round 1); SM3-RIV landed lots
       whose ordered day was never logged, so its lead time and on time are unknown, which a landed vendor can be and a rate of none cannot */
    oil: [
      { code: "SP2-LUM", rateNow: 7.6, rateMedian: 7.5, lots: 17, units: 340, lead: 0, leadOf: 15, onTime: 15, timed: 17, last: "2026-11-22" },
      { code: "SM3-RIV", rateNow: 8.1, rateMedian: 8, lots: 5, units: 150, lead: null, leadOf: 0, onTime: 0, timed: 0, last: "2026-11-30" }
    ]
  },
  totals: { toPay: 152, onOrder: 1530 }
};
const NIL = { rm: 0, lots: 0 };
const tally = (o) => ({ lots: 0, lead: null, leadOf: 0, onTime: 0, timed: 0, short: 0, ordered: 0, quality: null, marked: 0, cancelled: 0, never: 0, ...o });
const page = (code, o) => ({ vendor: true, version: 7, today: V_TODAY, code, books: [], state: "watch", late: 0, waiting: 0, lastBought: null, quiet: null, alsoCustomer: false, figure: null,
  stands: { onOrder: { ...NIL, units: 0 }, onWay: { ...NIL, units: 0 }, toPay: { ...NIL }, owedBack: { ...NIL }, writtenOff: { ...NIL } }, orders: { open: 0, done: 0, ended: 0 }, prices: [],
  spend: { months: [], share: {} }, deliveries: { days: 90, all: tally({}), recent: tally({}) }, notes: [], loans: [], lots: [], ...o });
const DAYS = ["2026-08-14", "2026-08-29", "2026-09-10", "2026-09-24", "2026-10-09", "2026-10-23", "2026-11-06", "2026-11-18"];
/* the last lots landed, newest first, each with its own rate: the rates given oldest first */
const hist = (rates) => rates.map((rate, i) => ({ rid: "p0" + (31 + i * 4), date: DAYS[DAYS.length - rates.length + i], units: 20, rate })).reverse();
export const VENDOR_PAGES = {
  "SP2-LUM": page("SP2-LUM", {
    books: ["oil", "gas"], state: "now", lastBought: "2026-11-22", quiet: 13, figure: { key: "toPay", word: "To pay", rm: 152 },
    stands: { onOrder: { rm: 480, lots: 1, units: 50 }, onWay: { rm: 0, lots: 0, units: 0 }, toPay: { rm: 152, lots: 1 }, owedBack: { ...NIL }, writtenOff: { ...NIL } }, orders: { open: 2, done: 17, ended: 0 },
    prices: [
      { book: "oil", rateNow: 7.6, rateLow: 7, rateHigh: 8, lots: 17, units: 340, last: "2026-11-18", spark: [7.4, 7.5, 8, 7.8, 7.6, 7.6], history: hist([7, 7.2, 7.67, 7.4, 7.5, 8, 7.8, 7.6]), costNow: 7.85,
        quote: { quotedOn: "2026-11-20", tiers: [{ qty: 1, total: 7.6, rate: 7.6 }, { qty: 20, total: 148, rate: 7.4 }] } },
      { book: "gas", rateNow: 54.67, rateLow: 54.67, rateHigh: 70, lots: 2, units: 12, last: "2026-11-18", spark: [70, 54.67], history: hist([70, 54.67]), costNow: 55.2, quote: null }
    ],
    spend: { months: [{ month: "2026-11", goods: 1200, freight: 30 }, { month: "2026-10", goods: 900, freight: 20 }, { month: "2026-08", goods: 3500, freight: 18 }], share: { oil: 40, gas: 100 } },
    deliveries: { days: 90, all: tally({ lots: 19, lead: 0, leadOf: 17, onTime: 15, timed: 17, short: 0, ordered: 340, quality: 4, marked: 3 }),
      recent: tally({ lots: 4, lead: 1, leadOf: 4, onTime: 3, timed: 4, short: 2, ordered: 80, cancelled: 1 }) },
    notes: [
      { date: "2026-11-22", how: "note", next: "2026-12-01", note: "Gas at 52 a unit from December if we take 30 units.", at: "2026-11-22T02:05:00.000Z" },
      { date: "2026-11-18", how: "delivery", lot: "p060", onTime: true, quality: 4, short: 0, note: "Two tins dented.", at: "2026-11-18T08:40:00.000Z" },
      { date: "2026-10-02", how: "note", next: null, note: "Pays on landing.", at: "2026-10-02T01:30:00.000Z" }
    ],
    loans: [
      { rid: "loan-v1", party: "SP2-LUM", date: "2026-09-01", product: "salt", form: "cash", value: 20, repaid: 15, remaining: 5, direction: "out", settled: false, settledOn: null },
      { rid: "loan-v2", party: "SP2-LUM", date: "2026-08-01", product: "oil", form: "salt", value: 4, repaid: 4, remaining: 0, direction: "in", settled: true, settledOn: "2026-08-20" }
    ],
    lots: VENDOR_LIST.lots.filter((l) => l.code === "SP2-LUM"),
    lends: true   /* loans are for associates and partners only; this vendor stands as one (src/maker-inputs.js vendorReading's lends), so its page draws Lend or borrow, and SA1-KOV's does not */
  }),
  "SD5-NOR": page("SD5-NOR", {
    books: ["salt"], state: "now", late: 1, lastBought: "2026-11-10", quiet: 25, figure: { key: "onOrder", word: "On order", rm: 150 }, stands: { onOrder: { rm: 150, lots: 1, units: 12.5 }, onWay: { ...NIL, units: 0 }, toPay: { ...NIL },
      owedBack: { ...NIL }, writtenOff: { rm: 40, lots: 1 } }, orders: { open: 1, done: 0, ended: 1 },
    prices: [{ book: "salt", rateNow: null, rateLow: null, rateHigh: null, lots: 1, units: 0, last: "2026-11-10", spark: [], history: [], costNow: 54.1, quote: null }],
    deliveries: { days: 90, all: tally({ lots: 2, cancelled: 1 }), recent: tally({}) }, lots: VENDOR_LIST.lots.filter((l) => l.code === "SD5-NOR")
  }),
  "CX1-ZED": page("CX1-ZED", {
    books: ["rice", "candy"], state: "soon", lastBought: "2026-11-22", quiet: 13, alsoCustomer: true, figure: { key: "onOrder", word: "On order", rm: 900 },
    stands: { onOrder: { rm: 900, lots: 1, units: 30 }, onWay: { ...NIL, units: 0 }, toPay: { ...NIL }, owedBack: { rm: 20, lots: 1 }, writtenOff: { ...NIL } }, orders: { open: 1, done: 1, ended: 0 },
    prices: [{ book: "rice", rateNow: 2.95, rateLow: 2.95, rateHigh: 2.95, lots: 1, units: 100, last: "2026-11-02", spark: [2.95], history: hist([2.95]), costNow: 3.05, quote: null }]
  }),
  "SM3-RIV": page("SM3-RIV", { books: ["oil", "candy", "rice"], state: "soon", lastBought: "2026-11-30", quiet: 5, figure: { key: "onWay", word: "On the way", rm: 650 },
    stands: { onOrder: { ...NIL, units: 0 }, onWay: { rm: 650, lots: 1, units: 40 }, toPay: { ...NIL }, owedBack: { ...NIL }, writtenOff: { ...NIL } }, orders: { open: 1, done: 5, ended: 0 } }),
  "SA1-KOV": page("SA1-KOV", { books: ["salt"], lastBought: "2026-11-18", quiet: 17, orders: { open: 0, done: 32, ended: 0 } }),
  "SF4-DAL": page("SF4-DAL", { books: ["salt"], lastBought: "2026-07-08", quiet: 150, orders: { open: 0, done: 2, ended: 0 } }),
  "SZ9-NEW": page("SZ9-NEW", {})
};
/* a lot of every kind the list reading names, for Orders and Needs you with both sides (test/orders-both.mjs, and the act audit's day with purchases in test/maker-act.mjs): To do (Late, To pay,
   Goods short), Open (Ordered, On the way expected today, Goods part received), Done, Ended (Cancelled, Never delivered), and one waiting under Approve, which neither draws */
export const ORDER_LOTS = [
  lot({ rid: "p070", code: "SD5-NOR", qty: 12.5, total: 650, cash: 650, oweUnits: 12.5, expectedOn: "2026-11-24", stage: "todo", word: "Late", date: "2026-11-22" }),
  lot({ rid: "p071", code: "SP2-LUM", book: "oil", qty: 20, total: 152, freight: 6, recv: 20, oweRM: 152, stage: "todo", word: "Goods received, unpaid", receivedOn: "2026-11-25", date: "2026-11-22" }),
  lot({ rid: "p073", code: "SA1-KOV", qty: 10, total: 500, cash: 500, recv: 8, oweUnits: 2, short: 2, stage: "todo", word: "Goods short", date: "2026-11-18" }),
  lot({ rid: "p072", code: "CX1-ZED", book: "rice", qty: 30, total: 900, oweRM: 900, oweUnits: 30, expectedOn: "2026-12-09", stage: "open", word: "Ordered", date: "2026-11-30" }),
  lot({ rid: "p074", code: "SM3-RIV", book: "oil", qty: 40, total: 650, cash: 650, oweUnits: 40, expectedOn: V_TODAY, stage: "open", word: "On the way", date: "2026-11-28" }),
  lot({ rid: "p075", code: "SP2-LUM", book: "gas", qty: 12, total: 600, cash: 300, recv: 4, oweUnits: 8, oweRM: 300, expectedOn: "2026-12-12", stage: "open", word: "Goods part received", date: "2026-11-26" }),
  lot({ rid: "p076", code: "SA1-KOV", qty: 20, total: 1060, cash: 1060, recv: 20, stage: "done", word: "Goods received and paid", receivedOn: "2026-11-30", closedOn: "2026-11-30", date: "2026-11-29" }),
  lot({ rid: "p077", code: "SF4-DAL", qty: 5, total: 300, stage: "ended", word: "Cancelled", closedOn: "2026-11-20", date: "2026-11-15" }),
  lot({ rid: "p078", code: "SD5-NOR", qty: 3, total: 150, cash: 150, stage: "ended", word: "Never delivered", closedOn: "2026-11-21", date: "2026-11-10" }),
  lot({ rid: null, draft: "2026-12-04T02:00:00.000Z", code: "SM3-RIV", qty: 6, total: 60, oweRM: 60, oweUnits: 6, stage: "open", word: "Ordered", waiting: true, date: "2026-12-04" })
];
export const ORDERS_LIST = { ...VENDOR_LIST, lots: ORDER_LOTS };
/* ORDERS AND NEEDS YOU DRAW THE LOTS OF THIS LIST (both sides on one card, the purchases from here), so the list a section is given unless it asks for more carries the same vendors
   and no lot: a section that draws Salt Admin for its sales finds Orders and Needs you holding its sales alone, as they did before the purchases joined them, and each of its checks reads what it was written
   against. A section about purchases (test/orders-both.mjs) or about the Vendors place's own lines (test/vendors-place.mjs) is handed VENDOR_LIST, lots and all. */
export const VENDOR_LIST_BARE = { ...VENDOR_LIST, lots: [] };
/* the answer a route of Vendors is given, or undefined for any other route */
export function vendorAnswer(route) {
  if (route === "/all/maker/vendors") return { ok: true, reading: VENDOR_LIST_BARE };
  const m = /^\/all\/maker\/vendor-of\/(.+)$/.exec(route), code = m && decodeURIComponent(m[1]);
  return m ? (VENDOR_PAGES[code] ? { ok: true, reading: VENDOR_PAGES[code] } : { ok: true, reading: { vendor: false } }) : undefined;
}
