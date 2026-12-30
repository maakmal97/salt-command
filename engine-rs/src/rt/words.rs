//! Every key and word the engine's code names, written by tools/words.mjs: a word's place here is its atom's number.

pub const WORDS: [&str; 2044] = [
    "", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__", "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
    "valueOf", "date", "qty", "rid", "total", "customer", "cash", "road", "cost", "note", "deliveredQty", "deliveredOn",
    "amend", "paidOn", "handover", "mod", "delivery", "listQty", "listRM", "product", "trip", "medQty", "medRM", "rev",
    "cancelled", "cancelledOn", "settledRM", "settledKg", "rebate", "rebateKg", "goodwill", "oneOff", "auto", "rewardOf", "ref", "refKg",
    "given", "rwdRate", "rwdStep", "rwdLoyal", "defaulted", "defaultedOn", "agreedOn", "coverRM", "coverUnits", "settle", "credit", "paidSplit",
    "downstream", "orderCode", "loyal", "status", "supplier", "receivedOn", "receivedQty", "freight", "expectedOn", "inTransit", "pending", "undone",
    "unpriced", "waived", "advanceUnits", "kind", "kg", "+10%", "+15%", "+20%", "+30%", "+5%", "+50%", "-10%",
    "-15%", "-20%", "-30%", "-5%", "-50%", "0.5", "1", "10", "12.5", "2.5", "20", "30",
    "4", "40", "5", "50", "7", "B", "COST_BASIS", "COST_MIN", "COST_RULE", "COUNTS", "COUNT_ON", "D",
    "Fq", "G", "INTRODUCTIONS", "LADDER", "LADDER_BY", "MARKET", "Median Price", "NOTES", "OPEN", "P", "PEOPLE", "PLACED",
    "PRICE", "PRICE_ENGINE", "PRICE_LOCK", "PRICE_LOCK_ON", "PRICE_SET", "PRODUCTS", "PROD_OPENING", "PROD_ORDER", "PROFILE_RULE", "PROFIT_RULE", "QUEUE_COMMITTED", "QUOTES",
    "R", "R0_NETWORK", "REWARD", "REWARD_OPEN", "RULES", "SHRINK_ATTRIB", "STATED_STOCK", "T", "T1", "T2", "T3", "TERMS",
    "TIER_OF", "TIER_RULE", "U", "V", "W", "_draft", "_lots", "a", "aRetail", "aWhole", "abnormalNote", "absorbed",
    "account", "ack", "acts", "add", "added", "adds", "admin", "advTotal", "afterLeak", "again", "against", "agreed",
    "align", "all", "alloc", "already", "amendKind", "amends", "amount", "anchorG", "anchorQ", "anchorX", "anchors", "answer",
    "append", "appended", "applied", "appoint", "approved", "ar", "arGross", "arList", "as", "ask", "asked", "assoc",
    "associate", "associates", "at", "attrib", "available", "averageCost", "avgDel", "b", "back", "bad", "balance", "band",
    "bands", "banned", "base", "basis", "before", "below", "best", "beyond", "big", "bigFrom", "bigShare", "bigger",
    "biggerShare", "blend", "boardBy", "boardSizes", "book", "booked", "booked_seq", "bound", "bulkExp", "buy", "buyRM", "buyUnits",
    "buyer", "buyers", "by", "byKey", "byProduct", "byRid", "c", "candy", "cap", "capped", "card", "cardNote",
    "cards", "cashRaw", "ceiling", "ceilingX", "centre", "changed", "claim", "claimId", "claimOf", "claimed", "clamp", "cleared",
    "close", "closed", "cls", "code", "cogs", "col", "collected", "collection", "cols", "commitUnits", "committed_at", "common",
    "completed_at", "concat", "conf", "contact", "contacts", "costBasis", "costPerKg", "costRule", "count", "counted", "counter", "counts",
    "cover", "coverDate", "coverDays", "coverFree", "coverGuard", "coverable", "creditCeilingRM", "creditDays", "creditUnits", "cross", "crossings", "cur",
    "currentStock", "customerRefunds", "cycles", "d", "d14", "d28", "d7", "dOn", "dSrc", "dated", "day", "days",
    "declined", "defRows", "defUnits", "defaultPO", "defaultProd", "defaultRM", "defaults", "delN", "delPerOrder", "deliv", "delivRaw", "delivered",
    "deliveredShare", "deliveryRM", "demand", "departed", "derived", "desk", "dflt", "dir", "direction", "dn", "does", "dots",
    "dow", "down", "draft", "drafted", "drift", "driftBooks", "due", "dues", "dv", "dynamic", "earlier", "early",
    "earned", "edit", "eff", "effEx", "elevate", "empty", "ends", "entries", "entry", "entryMoves", "error", "every",
    "exact", "expect", "f", "fallbackMargin", "fast", "fault", "fields", "fill", "filter", "find", "findIndex", "fingerprint",
    "first", "fits", "fixed", "flatMap", "floor", "floorCost", "floorEx", "floorTo", "floorX", "floors", "flour", "fold",
    "folded", "forEach", "forFriend", "forecast", "form", "free", "freightPerTrip", "freightRate", "frequent", "frequentPerMonth", "friend", "from",
    "fromLadder", "full", "fullPaid", "fullProvDays", "gHi", "gLo", "gap", "gaps", "gas", "gated", "gatedFriend", "geo",
    "get", "getTime", "getUTCDate", "getUTCDay", "gifts", "good", "goods", "goodwillRM", "grid", "gridFallback", "grossMargin", "habit",
    "habits", "hand", "handlingRM", "has", "held", "hi", "hide", "hideDays", "high", "history", "hol", "holVerifiedTo",
    "hold", "holdDays", "holidays", "hols", "how", "hurdle", "i", "ias2", "id", "imported", "incentive", "includes",
    "indexOf", "inn", "inputs", "intro", "introduced", "introducer", "introductions", "inventoriable", "isSalt", "iso", "item", "items",
    "join", "k", "key", "keys", "known", "ladder", "landed", "lapse", "lapseDays", "lapsed", "last", "lastRate",
    "late", "lateLong", "lateResetRepeat", "lateWindowDays", "latest", "lawStepped", "lead", "leadDays", "leadOf", "leak", "leakInfoFrom", "leakPct",
    "least", "ledgerKey", "ledgerStock", "left", "length", "lent", "less30", "level", "lift", "liftSince", "lifted", "light",
    "limit", "linkTo", "list", "live", "lo", "loan", "loanUnits", "loans", "localityFallback", "lock", "lockAge", "lockBase",
    "lockDays", "lockOn", "lockState", "locked", "lockedOn", "log", "long", "longLate", "lot", "lotDate", "lotFloor", "lotQty",
    "lots", "low", "lower", "loyalDays", "loyalOrders", "loyalWithinDays", "makerRequest", "map", "margin", "margin30", "marginDay", "marginPct",
    "marginShift", "marginX", "mark", "marked", "market", "marks", "markup", "markupCurve", "markupX", "max", "maxRm", "maxSize",
    "mean", "meanLot", "measured", "med", "medWas", "median", "memo", "method", "mg", "mid", "min", "minPerUnit",
    "minPoints", "minRm", "minSettled", "mine", "mix", "mode", "moneyRate", "more", "move", "moved", "movedAt", "movedOn",
    "movedUnits", "moves", "msgs", "multiples", "mv", "n", "name", "named", "need", "net", "never", "newBuyers",
    "newId", "newQty", "newTotal", "newest", "next", "nextRid", "none", "notes", "nrs", "nrsAt", "nrsBy", "nrsFixed",
    "nrsFloor", "num", "of", "off", "offRM", "offUnits", "oil", "ok", "old", "on", "onOpening", "onRows",
    "onTime", "onWay", "one", "oneOffWas", "only", "open", "opening", "openingRate", "operation", "order", "orderId", "orderKey",
    "orderShare", "ordered", "orders", "ordersDay", "out", "outside", "over", "overdueDays", "overstock", "oweRM", "oweUnits", "owed",
    "owedUnits", "owedWith", "owes", "p", "p25", "p75", "p90", "pOn", "pSrc", "pace", "paceActs", "pacePts",
    "paid", "paidOver", "pairs", "parent", "partner", "partners", "parts", "party", "passed", "pastTable", "paused", "pay",
    "payWin", "payload", "payments", "pct", "pend", "pendRows", "pendingUnits", "per", "perDay", "perMonth", "perOrder", "perUnit",
    "pin", "pinnedInMaster", "place", "placeholder", "places", "plain", "plan", "point", "points", "policy", "pop", "pr",
    "preOpening", "prepay", "presets", "price", "priceEx", "priceSet", "priced", "pricedSales", "prices", "priceset", "pricing", "prior",
    "problems", "prod", "prodOrder", "progress", "promRM", "promUnits", "proof", "pts", "purchases", "push", "q", "quality",
    "queueIt", "queued", "quiet", "quote", "quoteRate", "quotes", "r", "r2", "r3", "r3For", "r3Hurdle", "rare",
    "rareAfterDays", "rarePerMonth", "rate", "rate14", "rate28", "rateAsk", "rateHigh", "rateLow", "rateNow", "rates", "ratio", "raw",
    "rawDays", "reachDate", "reachDays", "reaches", "ready", "rec", "receivedPO", "recent", "recentDays", "recentShare", "recentUnits", "recorded",
    "recoverAbnormal", "recv", "recvUnits", "redate", "redeemable", "reduce", "referral", "refs", "refund", "refunds", "refused", "register",
    "registrationDependencies", "regular", "rej", "rejMove", "rel", "rename", "renames", "reorder", "reorderAt", "reorderUnits", "repaid", "repay",
    "repl", "replCost", "replace", "replay", "report", "request", "request_fingerprint", "resell", "reseller", "resource", "response", "restate",
    "retail", "retailExp", "retailTo", "revCollected", "revTotal", "reverse", "review", "reviewDays", "reviewMeasured", "revision", "reward", "rhythm",
    "rice", "ricejelly", "rids", "risk", "rm", "rmPerKm", "roadFactor", "rolls", "room", "roster", "round", "roundTo",
    "row", "rowKey", "rowNote", "rows", "rule", "rulePct", "rulePlaceholder", "rules", "run", "rung", "rungs", "s",
    "s053", "s208", "s234", "safety", "said", "sale", "sales", "salt", "sameDay", "sampleLoad", "sampleShare", "scale",
    "scaled", "score", "second", "selfUse", "selfUseLog", "set", "setOff", "setUTCDate", "settled", "settledOn", "settles", "share",
    "shares", "sheet", "shift", "short", "shortBy", "shortUnits", "shortfall", "shown", "shrink", "shrinkRate", "shrinkRaw", "shut",
    "side", "sig", "sigma", "sim", "since", "sinceLastDays", "sinceLot", "site", "siteOnly", "size", "sizes", "sizesBy",
    "slice", "slow", "small", "smallShare", "smallUpTo", "smaller", "sold", "soldUnits", "some", "sort", "sortBook", "spanFloorDays",
    "specialOrders", "specialRev", "spent", "splice", "split", "src", "st", "st2", "staged", "stale", "staleDays", "stand",
    "standDown", "start", "startFrom", "startsWith", "state", "stated", "statedStock", "statedStockBy", "step", "stock", "stockBasis", "stockCost",
    "stockCounted", "stockNote", "stood", "streak", "stream", "suggest", "sup", "supLost", "supLostRM", "supRecovGross", "supRecovNet", "supplierReceivable",
    "supply", "surplus", "switch", "t", "taken", "tap_fallback", "taper", "target", "tell", "tenOff", "tenureDays", "terms",
    "test", "then", "thin", "tier", "tierOf", "tierRule", "tiers", "time", "timePerOrder", "timed", "times", "to",
    "toFixed", "toGet", "toISOString", "toLowerCase", "toNext", "today", "took", "top", "trend", "trendRaw", "trim", "trips",
    "trueFloor", "twin", "txn", "txnPerDelivery", "type", "u", "uncosted", "uncounted", "undated", "under", "underFloor", "undo",
    "undoes", "unit", "unitCost", "unitShare", "units", "units14", "units28", "units30", "unitsPerMonth", "unsold", "unsoldFloor", "unstamped",
    "untaken", "untested", "up", "upTo", "use", "users", "usual", "v", "valueKg", "valueRM", "values", "vaultOutbox",
    "vaultReceipt", "verdict", "version", "wF", "wP", "wT", "wV", "waits", "walks", "wantBy", "warn", "was",
    "wasMoved", "wasPaid", "wasQty", "wasTotal", "wavg", "wavgBuy", "wavgBuyPrev", "way", "week", "weeks", "weights", "what",
    "when", "who", "whole", "wholesaleFrom", "why", "winBack", "winBackFloor", "window", "won", "wonBack", "worst", "writeOff",
    "writtenOff", "writtenOffOn", "writtenOffRM", "x", "y", "young", "zero", "\n", " ", " (", " (R2 via ", " (R3 referred by ",
    " (book said ", " (lots ", " (missing on one side)", " (no lot in ", " (pending lot)", " (pending, undated)", " (sales ", " (the party of a row is `party`, not `customer`)", " A ROLL AND NOT A COUNT; COUNT_ON is untouched.", " AT COST, NO CHARGE.</b> Their margin on their own buying and resale reached the step of ", " AT COST, NO CHARGE.</b> Their salt bought at or above their own price, paid in full, reached ", " Median at ",
    " Median, which still follows lot cost", " a partner: pays their partner price, keeps every associate property", " a partner: they pay their partner price, their own schedule and never under COGS, on every book; they keep every associate property", " a statement username if they have none, kept for life, on the next free spare account where there is one", " a unit (", " against ", " against loan ", " already belongs to another party", " already handed over", " already has a first week filed", " amendment: what changed is a judgement, left for a person", " an associate: R2 and R3 credit reaches them, their credit cap moves from the retail one to the associate one, their turnover hurdles to the associate hurdle, and they leave the customer reward table for the network bench",
    " and ", " and hide ", " and move COUNT_ON.", " and settle it", " and settled by the reward, so it is cost and not revenue; it goes with ", " as ", " as a point on the map, about a kilometre, where its place was found", " at ", " at 1 unit, ", " at 1 unit: ", " at the higher cost", " at the limit of ",
    " beside what they say they sent", " board", " by the sales of ", " carries a delivery on ", " carries a one-off mark that is not one the desk makes", " carries no Median stamp at its size, so it counts nothing toward ", " carries no cash, units, total or price.", " carries no date; an amendment is dated the day it happened, not the day the order was agreed", " carries no fields to set", " carries no valid new quantity and total", " carries only its party, its words and ", " cash, ",
    " characters at most.", " count of ", " count toward ", " days back", " days from ", " days of cover", " days of cover, usual ", " days)", " delivery", " figure to ", " figure was set ", " for ",
    " for order ", " for the units that left unpaid", " free to ", " free unit ", " freight", " from ", " from the Book by hand, never cancel it", " from the book", " handed over to ", " in all, ", " in all, held", " in cash",
    " in cash ", " in the contact log", " in their first week (R3)", " inventory held ", " inventory to ", " is ", " is already a partner", " is already an associate", " is already on the roster", " is already settled", " is banned", " is cancelled; reviving it is a judgement, left for a person",
    " is dated ", " is handed over in full", " is in their first week from ", " is named by another row of this batch: two rows cannot share one rid", " is neither", " is not a % from ", " is not a customer on the roster", " is not a note or a delivery mark.", " is not a product on this book", " is not a product on this book: register it in PRODUCTS and PROD_ORDER (and give it a quote) before its rows fold", " is not a rename this fold takes", " is not an associate or a partner; loans are for associates and partners only",
    " is not an associate with a reward opening", " is not an edit this fold takes", " is not held per customer on this book", " is not on the roster", " is not on the roster, so there is nothing to rename", " is on that day at that figure, and the book keeps one row of it a day: ", " is on the book", " is under ", " is undone by hand", " is what it can still take", " is written into the desk's own code, which a fold never edits, so this rename is left for a hand fold", " it Received, on the book already, if you recorded it, or Not found",
    " it comes to: ", " it counts nothing toward ", " it owes: the same money booked by two roads is a judgement, left for a person", " landed on ", " less ", " market move ", " match, so the edit does not say which", " matches ", " more on its way, so it cannot come to ", " more would take it ", " moves to ", " must be on the roster and appointed on an associate kind to be made a partner",
    " names ", " names a book twice, and a trip carries one row a book", " names more than one customer, and a trip is one customer's", " names no product", " needs one approved, receipt- and outbox-matched Add ID in this batch", " never carries a rid; a mark names its lot as lot.", " normal, said and not priced", " not raised: no landed cost of salt on ", " now earns ", " now), so ", " of ", " of it is on its way already, received or waiting under Approve and not folded yet",
    " of it paid by their credit, the refunds of theirs the fold closes; nothing handed over yet.", " of it stays open.", " of its credit found no open refund of ", " of its open refunds is no longer owed; remove it in ledger/book.json", " of loan ", " of the refund", " of this is already their refund on this order: mark the refund paid instead", " on ", " on hand on ", " on it, because ", " on loan ", " on the ",
    " on the map", " on the map, about a kilometre each", " on the map: ", " on the roll, a difference of ", " on this order", " on this order, placed at ", " open refunds of ", " opens on ", " or in this batch", " order, ", " ordered", " over the Ceiling",
    " over the Ceiling of ", " owed, no other figure: record the handover and the cash apart", " owing", " paid ", " paid and ", " paid by their credit, nothing moved", " paid in cash, order ", " paid in money, so no more of it is taken back here", " paid on ", " paid then, ", " parties", " party",
    " past the ", " payable back to the customer", " payable back to the customer.", " plus ", " price", " raised ", " reached this row after the payment was measured (", " received in cash at the handover, recorded on the desk, order ", " refund to ", " rows", " rows: one trip, one delivery, on one row", " sent against their account is booked on this order's row and not folded yet, so this claim would pay it twice: answer it once the fold lands",
    " settled in kind", " shrink", " sits after ", " spans more than one date, and a trip is one day's", " stand", " still owed on this order", " still owing after payments already on their way.", " still owing on ", " stood down as an associate on ", " their sales have earned after clearings already on their way.", " they recorded is waiting to be received, not ", " they say they sent is waiting to be received here, not ",
    " this row was booked under is already on the book", " times the COGS Floor) from ", " to ", " to +", " to the nearest ", " to the roster (the directory is not touched)", " to the roster as ", " to the roster as their resell account, which holds what they buy to sell on", " under ", " under the Floor", " under the Floor of ", " unit",
    " unit ", " unit / ", " unit already moved, which contradicts itself: restate qty by Modification for what moved, then cancel the remainder", " unit already received, which contradicts itself: restate qty by Modification for what arrived, then cancel the remainder", " unit at ", " unit cannot be defaulted on", " unit earned and ", " unit for ", " unit handed over as goods, so no more is taken back here", " unit handed over that this order never said: record the handover and the cash apart", " unit is not a size on their board, so there is no card at it", " unit moved → ",
    " unit on ", " unit received, not ", " unit reward, ", " unit to ", " unit, ", " unit, not ", " unit, so it cannot be recorded as a supplier default: a default means nothing arrived. Restate the quantity by Modification for what did arrive, then default the remainder", " unit, so it cannot be set", " unit, so no price can be set on it", " unit, so no price can be set on it: accept it at theirs", " unit. Give a reason and it stands as a one-off.", " units",
    " units at ", " units with ", " units)", " unsold", " until that lands", " via ", " was given under their own price since the last reward (his information only).", " was refused by the native fold plan; this trade remains staged until its registration can be applied", " was refused, so this one waits with it", " was refused: ", " was settled in kind", " wherever the book holds the code, after every other row in this batch; notes and history keep the old code",
    " wherever the book names it", " with ", " with its note", " with the same date, size and total is already on the book", " with the same party, date, size and total, marked so at entry on his word", " without being cancelled: clear the date, or cancel the row with it", " would pay it past what it owes", "\"", "#c5a059", "#d8c79c", "#e4e9ec", "%",
    "% ", "% above usual)", "% for money on credit", "% lift", "% of the next, ", "% off", "% over", "% to +", "'s ", "'s delivery, or with their next salt order where that has gone", "'s delivery, or with their next salt order where that has gone.", "'s first week, ",
    "'s orders placed in the ", "'s reward", "'s reward step once paid in full.", "'s reward: their orders placed in it count toward ", "'s step", "'s step once paid in full", "(cleared)", "(unset)", ")", ") names no row", ") with ", "), by ",
    "+", ",", ", ", ", ...", ", 1 unit to ", ", acknowledged", ", against the account (claim ", ", an order of ", ", and ", ", before it was agreed on ", ", but ", ", by ",
    ", carrying its one delivery", ", covered by ", ", delivery ", ", difference ", ", end buyer ", ", expected ", ", for ", ", held at nought or under: margin a day fell two weeks running while the move was up", ", hiding ", ", his reason: ", ", in the old unit (-1 to +1), so ", ", is before the order's day, ",
    ", its delivery on another row", ", its first handover, so the row moves from ", ", leaving ", ", moving 5 a day towards ", ", not ", ", nothing paid, nothing moved", ", nothing paid, nothing moved (order ", ", of ", ", of the ", ", of which ", ", on ", ", on behalf of a friend",
    ", order ", ", outside the band: ", ", outside their first week from ", ", paid in full. Raised by the fold at ", ", paid past what the row comes to", ", pending and undated", ", priced at ", ", recorded ", ", returned ", ", returned on ", ", set off as credit on ", ", settling it",
    ", so ", ", so it comes off the row's cash; the order owes it", ", so it counts nothing for ", ", so it counts toward ", ", so its figures are not amended", ", so nothing on it is taken back", ", so the sale is dated that day or after", ", so there is no card", ", so there is no row for this to amend", ", so this one is dated that day or after", ", so this would be a replay", ", the associate's resale account, where an R2 books since v611",
    ", the day it was agreed, from the entry", ", the day their sales start to count.", ", the landed cost that day, as a gift, so it is cost and not revenue; it goes with ", ", the rest left open", ", their customer ", ", then ", ", to be delivered", ", to collect", ", wanted by ", ", what was paid is kept as the price moves", ", where a new customer starts", ", which ",
    ", which already found it short, so the stated inventory stands", ", which stands on ", ", which the book no longer owes", ", with their first written-off sale, and earns no more reward.", "-", "-R", "-i", ".", ". ", ". A COUNT AND NOT A ROLL, so COUNT_ON.", ". Demand and stock add nothing.", ". Give a reason and it stands as a one-off.",
    ". His reason: ", ". Nothing paid and nothing handed over yet.", ". Raised by the fold at ", "0", "0.188693626", "00", "0000", "01", "03566", "1 stands", "1 unit", "1.0000",
    "1.83023", "100", "110", "120", "130", "140", "150", "2026-07-28", "2026-08-06", "2026-10-18T17:30:00Z", "2026-10-21", "2026-11-12T20:05:00Z",
    "2026-11-13", "2026-11-16", "2026-11-29", "2026-12-18", "2026-12-21", "2026-12-22", "9", "90", "93203473", "9999", ":", ": ",
    ": a loss of ", ": a new row needs a note", ": cash ", ": pays their partner price", ": record the handover, then the cash", ": the ", ": the difference the correction states", ": the sort is not a permutation of its input", ": to ", "; ", "; a count of this product came in this batch and stands, so the figure that now stands is ", "; cash (unset) to ",
    "; it moves no cash and is a cost of the loan", "; it moves no stock and no cash", "; pace ", "; remove ", "<b>LOYALTY UNIT: 1 UNIT OF SALT TO ", "<b>REWARD UNIT: 1 UNIT OF SALT TO ", "?", "A clearing by their sales is dated on or after ", "A contact row carries its kind, its day and its moment.", "A customer's reward is not redeemed: only an associate's is.", "A delivery mark", "A delivery mark says something: on time, quality, units short or a note.",
    "A departed party's reward waits until they return.", "A follow-up day is a real date in YYYY-MM-DD.", "A note", "A note is text of ", "A note needs its words.", "A repayment is in cash or goods, or cleared by their sales.", "ADDID", "AMEND", "APPOINT", "Absorbed is 0 by definition at full attribution.", "Add ", "Amend ID: re-key ",
    "Amended ", "Amended after Accept for order ", "Amendment", "Answer", "Associate", "BORROW", "BUY", "BUY ", "Borrowed ", "Buy ", "CJ4-OKR", "CLEAR BY SALES",
    "CM6-HCM", "COGS", "COUNT", "COUNT ", "COUNTED AT ", "CREDIT SHORT on ", "Cancellation", "Cancellation on ", "Cancelled", "Cash received at the handover, recorded on the desk, order ", "Choose a party on the roster, by its own code and not a resale account's.", "Choose a purchase lot the book holds.",
    "Choose an open loan.", "Cleared ", "Close", "Closed at ", "Completed", "Correction", "Correction on ", "DELIVERY MARK on ", "Default", "Delivered", "Delivery of ", "Desk entry",
    "EDIT", "Expat", "Fold-raised unit", "Fulfilment", "GIFT", "Give ", "Hand fold", "Handover", "Held", "IAS 2.11 costs of purchase include transport and handling directly attributable to acquisition; rate and basis both stated by him 27 Aug 2026", "IAS 2.16(a) abnormal amounts of wasted materials are expensed in the period incurred", "IAS 2.16(d) selling costs are excluded from the cost of inventories; 10 stated by him 27 Aug 2026, replacing the 50 v373 flagged as never derived",
    "IAS 38.69 advertising and promotional costs are expensed as incurred", "In-Kind", "Invalid Date", "LEND", "LOSS", "LOSS ", "LOST SALE ", "Lent ", "Locked on the first oil lot, the day it landed.", "Lowered ", "Loyal", "MARK PAID the ",
    "Make ", "Mark paid: the ", "Median ", "Modification", "Modification on ", "NOTE on ", "New", "No longer outside its price, so the one-off mark comes off this row.", "Note on ", "ONE delivery, to a customer who does not collect. NOT CHARGED since 06 Sep 2026, his instruction: the oil floor at 50 units had climbed over his stated 450 on the 10 of delivery alone, and his answer was to remove the delivery cost, so a delivered order carries the collected floor and no more", "On time is yes or no.", "Once that is folded, answer",
    "One-Time", "One-off: ", "Only a cash loan to an associate or a partner is cleared by their sales.", "Open", "Open · Advance", "Open · Deferred", "Ordered on the statements site, order ", "Out with no sale: ", "PARTNER", "PARTNER ", "PLACE", "PLACE ",
    "Paid", "Paid on the statements site against the account, by ", "Paid on the statements site, order ", "Partial", "Payment", "Payment of ", "Pending", "Place ", "Quality is a whole number from 1 to 5.", "R2", "R3", "R3 by join link: ",
    "R3: ", "RE-LOCKED v244 on the same 28 Jul lot, at the 06 Aug count. The lot has not changed; ", "REDEEM", "REGISTER", "REMOVE the ", "RENAME", "RENAME ", "REPAY", "RETIRED AS A STATED FIGURE (v503, his instruction of 07 Sep 2026): freight is typed on each lot as `freight`, and pxFreightRate() reads it per unit; this stands at 0 as the fallback for a book with no typed freight", "ROLLED AT ", "Re-anchor the Median: ", "Rebate offset ",
    "Receipt", "Redeem ", "Refund due", "Regular", "Remove the ", "Repaid ", "S", "SA5-BTR", "SELL", "SELL ", "SET THE BOARD for ", "SP7-PUD",
    "STALE ", "STALE refund on ", "Salt Admin entry", "Sell ", "Set ", "Set off as credit on ", "Site order", "Stock count: ", "Supplier, Friends and Family", "Switch the market off: demand and stock add nothing to the ", "Switch the market on: demand and stock add again from the next publish", "Switched off: demand and stock add nothing. Median ",
    "Switched off: every price is on the plain Median.", "T00:00:00+08:00", "T00:00:00Z", "THEIR % ", "TIER", "Taken back after Accept for order ", "That lot was bought from another vendor. Mark it from that vendor's page.", "The loan no longer exists.", "The lots on the book could not be read, so the mark could not be checked.", "The market move starts on ", "The reward is already spent or reserved by another input awaiting its fold.", "These numbers are the unlocked path\u{2019}s own output, captured rather than hand-computed: ",
    "This amendment kind is retired or unsupported.", "This associate has no reward opening on the book.", "This associate stood down on ", "This book has no configured reward.", "This book states no step.", "This clears ", "This repays ", "Tier I", "Tier II", "Tier III", "Undelivered", "Units short is a figure from nothing up to the lot's units.",
    "Unpaid", "Unpriced", "Withdrawn on the statements site by ", "Within the minute its order hears of the book: then answer", "[", "[object Map]", "[object Object]", "[object Set]", "\\", "]", "^t[0-9]{6,16}$", "_of",
    "a ", "a % entry names no customer", "a Counter trade names a party not on the book and has no server-verified Add ID dependency", "a Median point names its size, its price and its multiple", "a cancelled row is undone by hand", "a collection carries no delivery charge", "a dated row sits after an undated one", "a defaulted row is undone by hand", "a fixed ", "a follow-up day", "a line of a trip whose other line an order already names", "a lot that has received ",
    "a market edit names its book, its day and its moment", "a payment they recorded is still waiting for its row: receive that first", "a payment they say they sent waits on this order: answer it first", "a payment they say they sent waits on this order: answer it first, Received or Not found", "a place entry names no party", "a point", "a practice order is handed over and paid on the Counter alone", "a purchase", "a real total was set", "a refund marked paid needs the day it went back (YYYY-MM-DD)", "a rejected cash payment waits on this order: offer it again first", "a rejected handover waits on this order: offer it again, or mark it Not needed, first",
    "a repayment is in cash or goods, or cleared by sales; ", "a reward or loyalty unit the fold raised", "a row for ", "a sale is dated 21 Oct 2026 or after", "a sale is dated at most ", "a sale nothing has been handed over on cannot default: cancel it instead", "a sale of theirs on the book", "a sale paid in full has nothing to default on", "a sale with no customer", "a second order beside ", "a stream or a downstream without an associate credits nobody", "a test account",
    "a trip is the desk's own id on a sale, never ", "above", "acknowledged", "add-id", "addid", "agreed, nothing moved", "align|", "amber", "amend the order to another figure first", "an associate needs a stream, R2 or R3, to say how the credit reaches them", "an earlier amendment of this order is not on the book yet: wait for it to land", "an earlier amendment of this order is waiting to be drafted",
    "an earlier order of theirs now counts nothing at or under the day's Median, so this one no longer reaches the step", "an expected day is a lot's, never a sale's", "an older sale's order changes on the book, not here", "an older sale's order changes on the book, not here: record the handover and the cash apart", "an order already names it (", "an undo puts back figures, never the way", "anchor", "another live sale shares its key", "another row of trip ", "another sale, cancelled, shares its key", "append ", "append to ",
    "append to loans as borrowed in: it lands on the inventory and is owed back in kind", "append to loans as cash borrowed in: it moves the cash flow, not the inventory, and is owed back in cash", "append to loans as cash lent out: it moves the cash flow, not the inventory, and is owed back in cash", "append to loans as lent out: it leaves the inventory and is owed back in kind", "append to lostDemand; touches no stock and no cash", "append to selfUseLog; it draws stock and books no revenue", "append to selfUseLog; it is dated on or before the ", "appoint ", "are not correctable fields", "as booked", "assumed", "at or under the day's Median at its size",
    "back from", "back to", "barter", "base ", "before ", "boolean", "borrowed from ", "bottom", "bought once, no history, and the full term assumed", "bucket", "buyPlusPct", "by ",
    "by,side,why", "canc", "cancel", "cancelled order", "cancelled order ", "cancelling this lot would leave it carrying ", "cancelling this row would leave it carrying ", "cannot be recorded against it: revive it by Correction first, or record the movement on the row that actually carries it", "carried the book; best price on the desk", "cash at the counter", "change", "change it to another figure, or change that sale instead",
    "clearing by their sales", "code,id", "collect", "complete", "consistent mid", "correct ", "corrected", "cover|", "credit set off: ", "date the pending row ", "def", "deliver",
    "delivery ", "demand +", "done", "drift|", "dropped the old figure: ", "dueMoney", "dueStock", "dyn|", "engine", "every tier is the same size", "every unit is handed over already: record the cash with Paid", "false",
    "fewer than two quoted tiers", "file ", "file a delivery mark on ", "file a note on ", "file no first week for ", "from ", "function", "gift", "give ", "good record", "goods ", "green",
    "habit|", "handed over ", "handed over and paid", "handed over and paid hands over the whole order, ", "handed over and paid takes the ", "imp-", "import", "in", "in from", "inkind", "inventory", "is not a correctable field",
    "is not drafted yet", "it counts once more", "it does not set what undoing that move sets", "it names no code", "it names no step", "it names the row's figures in a shape the desk does not make", "its first handover moves its row to ", "its lot, on time, quality and units short", "its order carries no Median stamp at its size, which counts nothing for a partner", "its order sits at or under the day's Median, which counts nothing for a partner", "its order sits under the day's Median, which counts nothing for a partner's order for a friend", "its payment was undone or the order cancelled",
    "its payment was undone, or its order was changed or cancelled", "its pending row ", "its row already shows ", "its trip's ", "keep", "keeps the figure it held", "key ", "l", "large and regular", "latestCogs", "leak is now carried in the price and nothing is absorbed. Effective cost 53.19 to 60.01. ", "lent to ",
    "level|", "loan ", "loan:", "look", "loss", "loss: ", "lostDemand", "lotMark", "loyalty", "loyalty unit for ", "loyalty unit: ", "make ",
    "mark the ", "marketOff", "marketOn", "market|", "modified", "money is already on its way to this row: decide it before taking any back", "money is already on its way to this row: decide it before undoing a move", "money is on its way to this order, so its cash hold stands", "money, a Correction or a yes is on its way to it", "move ", "move the statement account to the new code, its username unchanged, with any place override and the suite's fixtures", "movesOf: not a plan built by planBatch",
    "nameless", "neutral", "new", "newest lot", "no date", "no demand measured", "no floor is known at ", "no loan ", "no open refund of ", "no rid", "no row on the book matches ", "no size or goods to carry",
    "no tier is held or proposed for them on ", "non-revenue", "nonrev", "not a sale", "not set", "not stated", "nothing", "nothing has been booked on this row since it was entered", "nothing is owed on this order: record the handover alone", "nothing they recorded is waiting to be received here", "nothing was handed over, so there is nothing to close at: cancel it instead", "nowhere",
    "null", "number", "object", "occasional mid", "on ", "on the old scale", "one row of trip ", "one-off", "only a customer is brought in", "only the newest move on a row is undone, and that is no longer the move asked for", "order ", "out to",
    "over 14 days of cover", "oweMoney", "oweStock", "paid ", "paid ahead of delivery", "paid late", "paid very late", "part", "part of this order is handed over already: record the rest as Handed over, then Paid", "partial", "partner is true or absent", "partner: ",
    "partyNote", "payhand", "pendingt", "period", "placed", "prompt", "pxCost|", "rare and large", "re-anchor the ", "re-key ", "received", "record the ",
    "record the handover without closing, or amend the order to another figure first", "recording", "red", "redeem", "refund payable: ", "refundPaid", "refundRemove", "rejected", "remove the ", "repaid by ", "repaid to ", "repayment",
    "repays ", "repeat", "restate ", "restated", "reward opening: ", "reward unit: ", "reward:", "rm100", "rm110", "rm120", "rm130", "rm140",
    "rm150", "rm90", "roll the shelf by ", "rule|", "sample", "say how much cash was taken", "say how much was received", "say what is lowered: what is paid, what is handed over, or both", "say why, in one line of 3 to 120 characters, with no < or >", "set ", "set the stated ", "shorts",
    "size ", "small and often", "small and rare", "so ", "soft", "start ", "stated by him 24 Aug 2026", "stays on the Median Price at 0%", "still owing money or goods", "stock +", "stock count", "string",
    "suggest|", "switch the ", "that change is undone by hand", "that change on a site order is undone by hand", "that change was booked before a change said what it replaced, so it is undone by hand", "that claim of theirs is not waiting any more: look again", "that claim was filed not found, and its row with it: it cannot be received now", "that is more than the ", "that is what the order already holds", "that is what the order already says", "that is what the order already says was handed over", "that step moved nothing",
    "the ", "the % entry for ", "the 1 unit", "the account has no username", "the approved Add ID ", "the book could not be read, so the cash hold stands: try again in a minute", "the cash is still being recorded: try again in a minute", "the corrected row would be cancelled AND carry ", "the corrected row would be cancelled on ", "the corrected row would carry a cancelled-on date of ", "the correction on ", "the customer",
    "the date cannot be cleared: money or stock has moved against this row, and an undated row reads as pending, which a row with movement is not", "the day of the sale cannot be after today", "the day of the sale is a date", "the day was not read, so paid in advance after lateness cannot be decided: try again in a minute", "the default ask, and the price the curve is fitted to", "the delivery charge has to be a figure from nothing", "the desk", "the expected day, ", "the floor", "the fold has no day to start it", "the goods' price has to be a figure above nothing", "the half of the leak that is samples, testers and advertising",
    "the lock was deleted, pxCost() run fresh at attrib 1, and the result written back here. ", "the lot is on order and nothing has arrived", "the lot would be cancelled, so it has no expected day to set: an expected day is for a lot still to arrive", "the lot would be never delivered, so it has no expected day to set: an expected day is for a lot still to arrive", "the lot would be wholly received, so it has no expected day to set: an expected day is for a lot still to arrive", "the lot's goods moved since it was measured (", "the mirror is being seeded: try again in a minute", "the modification on ", "the newest lot of it came in on ", "the one-off mark on this correction is not one the desk makes", "the order and its row do not agree yet: wait for the Desk to catch up, then try again", "the order has a move the book has not heard yet: wait for it to land",
    "the order has a payment the book has not heard yet: wait for it to land", "the order is now under their price", "the order is still open, so its cash hold stands", "the order was closed at what was handed over, so its size stays; amend the price or the delivery", "the order's cost follows its quantity", "the order's row is not on the book", "the order's row is not on the book yet: wait for it to land", "the price has to be a figure above nothing", "the pricing snapshot carries no cards yet: the next re-seed brings them", "the reason is one line of 3 to 120 characters, with no < or >", "the rid ", "the row",
    "the row at ", "the row carries no date and the entry typed none; every row on the ledger is dated (v487)", "the row has ", "the row holds only ", "the row its first handover redates is not on the book, so there is no row for this to amend", "the row no longer holds that handover", "the row no longer holds that payment", "the row owes ", "the row's goods moved since it was measured (", "the row's money moved since it was measured (", "the share of orders delivered rather than collected; four in five come and collect", "the site's orders were not read, so paid in advance cannot be decided: try again in a minute",
    "the size cannot go under the ", "the size has to be a figure above nothing", "the take-back on ", "the take-back was refused: ", "the trip id is not one the desk mints", "the undo changed since it was read: read the order again", "the undo on ", "the undo was refused: ", "the undo was refused: it does not set what undoing that move sets", "the undo was refused: the row already says what undoing that move sets", "the units handed over have to be a figure from zero to the ", "the way is collect or deliver",
    "their credit is paid on this row and is not taken back here", "their friend price", "their newest salt sale is dated ", "their next salt handover once ", "their order that day (", "their partner price", "their price at ", "there is no such row", "these rows name more than one trip", "they were paused that day (", "this lot has received ", "this lot is already a supplier default, so it cannot take a payment or a receipt: restate it by Correction first if it was marked in error",
    "this only takes back: a payment or a handover is recorded as it arrives", "this order", "this order is ", "this order is written off: nothing is handed over or paid on it", "this row is already cancelled, so ", "tierAt|", "tierset", "tight", "to ", "took the observed rate from 16.19% to 18.87%, and SHRINK_ATTRIB went to 1, so the whole ", "trail", "trip ",
    "true", "two live sales of one day and figure, which no order can tell apart (with s053)", "two live sales of one day and figure, which no order can tell apart (with s208)", "undefined", "undelivered", "unknown collection ", "unpaid", "unread", "unsoldFloor|", "waiting", "walkTo|", "was rejected",
    "way ", "what a stranger is quoted, the least any customer but a partner pays", "what changed is the leak behind it and the attribution in front of it. The 33.14 count ", "what is paid and what is handed over are figures from nothing", "what they owe moved since this cash was taken: nothing was recorded", "what was paid is kept as the price moves", "with no Median stamp at its size", "without the % unit", "would be a replay: the rid ", "writeoff", "written off", "yellow",
    "{", "|", "|before", "}",
];
/// Their places in the order of their bytes, for the look up while compiling.
pub static ORDER: [u16; 2044] = [
    0, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014, 1015, 1016, 1017, 1018, 1019, 1020, 1021, 1022, 1023, 1024, 1025,
    1026, 1027, 1028, 1029, 1030, 1031, 1032, 1033, 1034, 1035, 1036, 1037, 1038, 1039, 1040, 1041, 1042, 1043, 1044, 1045, 1046, 1047, 1048, 1049,
    1050, 1051, 1052, 1053, 1054, 1055, 1056, 1057, 1058, 1059, 1060, 1061, 1062, 1063, 1064, 1065, 1066, 1067, 1068, 1069, 1070, 1071, 1072, 1073,
    1074, 1075, 1076, 1077, 1078, 1079, 1080, 1081, 1082, 1083, 1084, 1085, 1086, 1087, 1088, 1089, 1090, 1091, 1092, 1093, 1094, 1095, 1096, 1097,
    1098, 1099, 1100, 1101, 1102, 1103, 1104, 1105, 1106, 1107, 1108, 1109, 1110, 1111, 1112, 1113, 1114, 1115, 1116, 1117, 1118, 1119, 1120, 1121,
    1122, 1123, 1124, 1125, 1126, 1127, 1128, 1129, 1130, 1131, 1132, 1133, 1134, 1135, 1136, 1137, 1138, 1139, 1140, 1141, 1142, 1143, 1144, 1145,
    1146, 1147, 1148, 1149, 1150, 1151, 1152, 1153, 1154, 1155, 1156, 1157, 1158, 1159, 1160, 1161, 1162, 1163, 1164, 1165, 1166, 1167, 1168, 1169,
    1170, 1171, 1172, 1173, 1174, 1175, 1176, 1177, 1178, 1179, 1180, 1181, 1182, 1183, 1184, 1185, 1186, 1187, 1188, 1189, 1190, 1191, 1192, 1193,
    1194, 1195, 1196, 1197, 1198, 1199, 1200, 1201, 1202, 1203, 1204, 1205, 1206, 1207, 1208, 1209, 1210, 1211, 1212, 1213, 1214, 1215, 1216, 1217,
    1218, 1219, 1220, 1221, 1222, 1223, 1224, 1225, 1226, 1227, 1228, 1229, 1230, 1231, 1232, 1233, 1234, 1235, 1236, 1237, 1238, 1239, 1240, 1241,
    1242, 1243, 1244, 1245, 1246, 1247, 1248, 1249, 1250, 1251, 1252, 1253, 1254, 1255, 1256, 1257, 1258, 1259, 1260, 1261, 1262, 1263, 1264, 1265,
    1266, 1267, 1268, 1269, 1270, 1271, 1272, 1273, 1274, 1275, 1276, 1277, 1278, 1279, 1280, 1281, 1282, 1283, 1284, 77, 78, 79, 80, 81,
    82, 1285, 1286, 1287, 1288, 1289, 1290, 1291, 1292, 1293, 1294, 1295, 1296, 1297, 1298, 1299, 1300, 1301, 1302, 1303, 1304, 1305, 1306, 1307,
    1308, 1309, 1310, 1311, 1312, 1313, 1314, 1315, 1316, 1317, 1318, 1319, 1320, 1321, 1322, 1323, 1324, 1325, 1326, 1327, 1328, 1329, 1330, 1331,
    1332, 1333, 1334, 1335, 1336, 1337, 1338, 1339, 1340, 1341, 1342, 1343, 1344, 1345, 1346, 1347, 1348, 1349, 1350, 1351, 1352, 1353, 1354, 1355,
    1356, 1357, 1358, 1359, 1360, 83, 84, 85, 86, 87, 88, 1361, 1362, 1363, 1364, 1365, 1366, 1367, 1368, 1369, 1370, 1371, 1372, 89,
    1373, 1374, 1375, 1376, 90, 1377, 1378, 1379, 1380, 91, 1381, 1382, 92, 1383, 1384, 1385, 1386, 93, 94, 1387, 1388, 1389, 1390, 1391,
    1392, 1393, 1394, 1395, 1396, 1397, 95, 96, 97, 98, 99, 100, 1398, 1399, 1400, 1401, 1402, 1403, 1404, 1405, 1406, 1407, 1408, 1409,
    1410, 1411, 1412, 1413, 1414, 1415, 1416, 1417, 1418, 1419, 1420, 1421, 1422, 1423, 1424, 1425, 1426, 1427, 1428, 1429, 1430, 1431, 1432, 1433,
    1434, 1435, 1436, 1437, 1438, 1439, 1440, 1441, 1442, 1443, 1444, 101, 1445, 1446, 1447, 1448, 1449, 1450, 1451, 1452, 1453, 102, 103, 104,
    1454, 1455, 1456, 105, 106, 1457, 1458, 1459, 1460, 1461, 1462, 1463, 1464, 1465, 1466, 1467, 1468, 1469, 1470, 107, 1471, 1472, 1473, 1474,
    1475, 1476, 1477, 1478, 108, 1479, 109, 1480, 1481, 1482, 1483, 1484, 1485, 1486, 1487, 1488, 110, 1489, 1490, 111, 112, 1491, 1492, 1493,
    1494, 1495, 1496, 1497, 1498, 1499, 113, 1500, 1501, 1502, 114, 1503, 1504, 1505, 115, 1506, 1507, 1508, 1509, 116, 1510, 1511, 1512, 1513,
    1514, 1515, 1516, 1517, 1518, 1519, 117, 1520, 1521, 118, 1522, 1523, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 1524,
    1525, 1526, 1527, 1528, 1529, 1530, 1531, 130, 131, 1532, 132, 133, 1533, 1534, 1535, 1536, 1537, 1538, 1539, 1540, 1541, 1542, 1543, 1544,
    134, 135, 1545, 136, 1546, 1547, 1548, 1549, 1550, 1551, 1552, 1553, 1554, 1555, 1556, 1557, 1558, 137, 1559, 1560, 1561, 138, 1562, 1563,
    1564, 1565, 1566, 1567, 1568, 1569, 1570, 1571, 1572, 139, 1573, 1574, 140, 141, 142, 143, 1575, 1576, 144, 145, 1577, 1578, 1579, 1580,
    1581, 1582, 1583, 1584, 1585, 1586, 1587, 1588, 1589, 1590, 1591, 1592, 1593, 146, 1594, 1595, 1596, 1597, 147, 148, 1598, 1599, 1600, 1601,
    1602, 1603, 1604, 1605, 1606, 1, 2, 3, 4, 5, 149, 150, 1607, 151, 1608, 1609, 1610, 1611, 1612, 1613, 1614, 1615, 1616, 1617,
    1618, 1619, 1620, 1621, 1622, 1623, 1624, 1625, 1626, 1627, 1628, 1629, 1630, 1631, 1632, 1633, 1634, 1635, 1636, 1637, 1638, 1639, 1640, 1641,
    1642, 1643, 1644, 152, 153, 154, 1645, 155, 156, 157, 1646, 158, 159, 1647, 160, 1648, 161, 162, 163, 74, 164, 165, 166, 167,
    1649, 54, 168, 1650, 169, 170, 171, 1651, 24, 1652, 172, 173, 174, 1653, 1654, 1655, 1656, 1657, 1658, 1659, 1660, 1661, 1662, 175,
    176, 177, 178, 1663, 1664, 1665, 179, 180, 1666, 1667, 1668, 1669, 1670, 1671, 1672, 1673, 1674, 181, 182, 183, 1675, 184, 185, 186,
    187, 1676, 188, 1677, 189, 190, 191, 192, 193, 1678, 194, 1679, 195, 44, 196, 197, 198, 199, 200, 1680, 1681, 201, 202, 203,
    204, 205, 1682, 206, 1683, 207, 208, 1684, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 1685, 1686,
    1687, 1688, 223, 1689, 224, 225, 1690, 226, 227, 228, 229, 230, 1691, 1692, 231, 232, 233, 234, 1693, 1694, 36, 1695, 1696, 37,
    1697, 1698, 235, 1699, 236, 237, 238, 239, 240, 1700, 18, 1701, 241, 242, 243, 244, 1702, 1703, 245, 246, 247, 248, 249, 250,
    251, 1704, 252, 253, 254, 255, 1705, 256, 257, 1706, 258, 259, 260, 261, 262, 263, 1707, 264, 265, 266, 1708, 6, 267, 268,
    1709, 1710, 20, 269, 270, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 55, 56, 281, 1711, 58, 1712, 282, 283, 284,
    285, 286, 287, 288, 17, 289, 290, 291, 292, 293, 294, 295, 296, 13, 1713, 297, 298, 299, 300, 1714, 301, 302, 303, 304,
    305, 52, 53, 306, 307, 308, 309, 310, 1715, 311, 23, 22, 312, 28, 1716, 313, 314, 1717, 315, 316, 317, 318, 319, 320,
    321, 322, 1718, 323, 324, 325, 60, 326, 327, 328, 329, 1719, 1720, 330, 1721, 1722, 331, 332, 333, 1723, 334, 335, 336, 337,
    338, 339, 340, 341, 342, 1724, 343, 344, 345, 346, 347, 1725, 1726, 348, 349, 68, 350, 351, 1727, 352, 353, 1728, 354, 1729,
    1730, 1731, 1732, 355, 356, 357, 358, 359, 360, 361, 362, 363, 364, 365, 366, 367, 368, 369, 370, 371, 372, 373, 374, 375,
    376, 377, 67, 378, 379, 380, 381, 382, 383, 1733, 384, 385, 386, 387, 1734, 388, 389, 390, 391, 392, 393, 394, 395, 396,
    397, 398, 399, 1735, 400, 1736, 48, 401, 1737, 402, 1738, 42, 403, 1739, 404, 405, 406, 407, 408, 1740, 409, 1741, 1742, 1743,
    1744, 410, 26, 411, 7, 412, 413, 414, 415, 416, 417, 418, 419, 420, 421, 422, 423, 424, 425, 426, 427, 428, 1745, 1746,
    429, 1747, 1748, 69, 430, 431, 432, 1749, 433, 434, 435, 436, 437, 438, 439, 1750, 1751, 1752, 8, 440, 441, 1753, 1754, 1755,
    1756, 1757, 442, 443, 1758, 1759, 1760, 1761, 1762, 1763, 1764, 1765, 1766, 1767, 444, 445, 1768, 1769, 446, 1770, 447, 76, 75, 448,
    1771, 449, 450, 451, 452, 453, 1772, 454, 455, 456, 457, 458, 459, 460, 1773, 461, 462, 463, 464, 465, 1774, 466, 467, 468,
    469, 470, 471, 472, 473, 1775, 474, 475, 1776, 476, 477, 478, 479, 480, 481, 482, 29, 30, 483, 484, 485, 1777, 1778, 486,
    487, 488, 489, 490, 491, 492, 493, 494, 495, 496, 497, 498, 499, 1779, 1780, 1781, 1782, 500, 501, 502, 1783, 503, 504, 505,
    506, 62, 507, 508, 509, 1784, 1785, 1786, 1787, 510, 511, 512, 513, 514, 515, 516, 517, 518, 1788, 519, 520, 1789, 1790, 1791,
    521, 522, 523, 524, 525, 526, 527, 528, 529, 530, 531, 33, 34, 532, 533, 534, 535, 536, 537, 538, 539, 540, 541, 542,
    543, 544, 27, 545, 1792, 1793, 1794, 1795, 1796, 546, 547, 548, 1797, 1798, 549, 550, 551, 552, 553, 1799, 554, 555, 556, 557,
    558, 559, 1800, 560, 561, 1801, 562, 1802, 563, 564, 565, 566, 567, 1803, 568, 569, 1804, 1805, 1806, 1807, 1808, 1809, 1810, 1811,
    1812, 1813, 570, 1814, 1815, 1816, 1817, 21, 571, 1818, 1819, 1820, 1821, 1822, 1823, 572, 573, 574, 575, 576, 1824, 577, 1825, 1826,
    1827, 578, 579, 580, 581, 582, 583, 584, 585, 1828, 1829, 586, 587, 588, 589, 590, 1830, 1831, 43, 591, 592, 1832, 1833, 593,
    594, 595, 596, 597, 1834, 61, 598, 599, 600, 601, 602, 603, 604, 1835, 605, 606, 1836, 607, 608, 1837, 609, 1838, 610, 611,
    612, 613, 614, 615, 616, 617, 618, 619, 620, 621, 622, 623, 624, 1839, 1840, 1841, 1842, 25, 625, 59, 626, 627, 1843, 1844,
    1845, 628, 1846, 1847, 629, 630, 631, 1848, 632, 633, 634, 635, 636, 1849, 637, 638, 639, 640, 641, 70, 642, 1850, 643, 644,
    645, 646, 647, 1851, 648, 649, 650, 1852, 651, 652, 653, 654, 655, 656, 657, 658, 659, 660, 661, 662, 663, 664, 665, 666,
    667, 668, 669, 670, 671, 672, 673, 674, 31, 675, 676, 677, 1853, 678, 9, 679, 680, 681, 1854, 682, 14, 683, 684, 685,
    686, 687, 688, 689, 690, 691, 692, 693, 694, 695, 1855, 696, 697, 698, 699, 700, 701, 702, 703, 704, 705, 706, 707, 708,
    1856, 1857, 709, 710, 711, 712, 40, 41, 713, 1858, 65, 714, 66, 715, 716, 717, 718, 1859, 1860, 719, 1861, 720, 721, 722,
    1862, 723, 1863, 724, 725, 46, 47, 726, 727, 728, 1864, 1865, 1866, 729, 730, 731, 732, 733, 734, 735, 1867, 736, 1868, 737,
    738, 739, 740, 741, 742, 1869, 1870, 743, 1871, 1872, 1873, 744, 745, 746, 747, 748, 749, 750, 751, 752, 753, 754, 755, 1874,
    1875, 756, 757, 758, 35, 759, 760, 761, 762, 763, 764, 765, 766, 1876, 1877, 1878, 45, 767, 768, 769, 15, 770, 771, 772,
    1879, 1880, 1881, 1882, 1883, 1884, 1885, 773, 19, 774, 1886, 775, 776, 777, 778, 779, 780, 781, 782, 783, 784, 785, 786, 787,
    1887, 788, 789, 790, 51, 49, 50, 791, 792, 793, 794, 795, 796, 797, 798, 799, 800, 1888, 801, 802, 1889, 1890, 1891, 1892,
    803, 804, 805, 806, 807, 808, 809, 1893, 1894, 810, 811, 57, 812, 39, 813, 38, 814, 815, 816, 817, 818, 819, 820, 821,
    822, 1895, 823, 824, 825, 826, 827, 828, 829, 830, 831, 832, 833, 834, 835, 836, 837, 1896, 838, 839, 840, 841, 842, 1897,
    1898, 843, 844, 845, 1899, 1900, 846, 847, 848, 849, 850, 851, 852, 853, 854, 855, 856, 857, 858, 859, 860, 861, 862, 863,
    864, 865, 1901, 866, 867, 868, 869, 1902, 870, 871, 63, 1903, 872, 1904, 873, 1905, 1906, 874, 875, 876, 877, 878, 879, 880,
    1907, 881, 1908, 882, 883, 884, 885, 886, 64, 887, 888, 889, 890, 1909, 891, 892, 893, 894, 895, 896, 897, 898, 899, 900,
    1910, 1911, 1912, 1913, 1914, 1915, 1916, 1917, 1918, 1919, 1920, 1921, 1922, 1923, 1924, 1925, 1926, 1927, 1928, 1929, 1930, 1931, 1932, 1933,
    1934, 1935, 1936, 1937, 1938, 1939, 1940, 1941, 1942, 1943, 1944, 1945, 1946, 1947, 1948, 1949, 1950, 1951, 1952, 1953, 1954, 1955, 1956, 1957,
    1958, 1959, 1960, 1961, 1962, 1963, 1964, 1965, 1966, 1967, 1968, 1969, 1970, 1971, 1972, 1973, 1974, 1975, 1976, 1977, 1978, 1979, 1980, 1981,
    1982, 1983, 1984, 1985, 1986, 1987, 1988, 1989, 1990, 1991, 1992, 1993, 1994, 1995, 1996, 1997, 1998, 901, 1999, 2000, 2001, 902, 2002, 2003,
    2004, 2005, 2006, 2007, 2008, 903, 2009, 904, 905, 906, 2010, 2011, 907, 908, 909, 910, 911, 2012, 912, 913, 914, 10, 915, 916,
    11, 917, 918, 2013, 919, 16, 2014, 920, 921, 922, 32, 2015, 923, 2016, 924, 925, 2017, 2018, 926, 927, 928, 929, 930, 931,
    932, 2019, 2020, 933, 934, 935, 936, 71, 937, 938, 939, 940, 941, 942, 943, 944, 2021, 2022, 72, 2023, 945, 946, 2024, 947,
    948, 949, 950, 951, 952, 953, 954, 955, 956, 12, 957, 958, 959, 960, 961, 962, 963, 964, 965, 966, 2025, 967, 73, 2026,
    968, 969, 970, 971, 2027, 972, 973, 974, 975, 976, 977, 978, 979, 2028, 980, 981, 982, 983, 2029, 2030, 2031, 2032, 2033, 984,
    985, 986, 987, 988, 989, 990, 991, 2034, 2035, 992, 993, 994, 2036, 995, 2037, 2038, 996, 997, 998, 999, 1000, 2039, 1001, 1002,
    2040, 2041, 2042, 2043,
];
/// How many of the first are the names every object of the language answers to.
pub const INBORN: u32 = 12;
/// The keys that are names.
#[allow(non_upper_case_globals)]
pub mod k {
    use super::super::K;
    pub const toString: K = K(11);
    pub const valueOf: K = K(12);
    pub const date: K = K(13);
    pub const qty: K = K(14);
    pub const rid: K = K(15);
    pub const total: K = K(16);
    pub const customer: K = K(17);
    pub const cash: K = K(18);
    pub const road: K = K(19);
    pub const cost: K = K(20);
    pub const note: K = K(21);
    pub const deliveredQty: K = K(22);
    pub const deliveredOn: K = K(23);
    pub const amend: K = K(24);
    pub const paidOn: K = K(25);
    pub const handover: K = K(26);
    pub const r#mod: K = K(27);
    pub const delivery: K = K(28);
    pub const listQty: K = K(29);
    pub const listRM: K = K(30);
    pub const product: K = K(31);
    pub const trip: K = K(32);
    pub const medQty: K = K(33);
    pub const medRM: K = K(34);
    pub const rev: K = K(35);
    pub const cancelled: K = K(36);
    pub const cancelledOn: K = K(37);
    pub const settledRM: K = K(38);
    pub const settledKg: K = K(39);
    pub const rebate: K = K(40);
    pub const rebateKg: K = K(41);
    pub const goodwill: K = K(42);
    pub const oneOff: K = K(43);
    pub const auto: K = K(44);
    pub const rewardOf: K = K(45);
    pub const r#ref: K = K(46);
    pub const refKg: K = K(47);
    pub const given: K = K(48);
    pub const rwdRate: K = K(49);
    pub const rwdStep: K = K(50);
    pub const rwdLoyal: K = K(51);
    pub const defaulted: K = K(52);
    pub const defaultedOn: K = K(53);
    pub const agreedOn: K = K(54);
    pub const coverRM: K = K(55);
    pub const coverUnits: K = K(56);
    pub const settle: K = K(57);
    pub const credit: K = K(58);
    pub const paidSplit: K = K(59);
    pub const downstream: K = K(60);
    pub const orderCode: K = K(61);
    pub const loyal: K = K(62);
    pub const status: K = K(63);
    pub const supplier: K = K(64);
    pub const receivedOn: K = K(65);
    pub const receivedQty: K = K(66);
    pub const freight: K = K(67);
    pub const expectedOn: K = K(68);
    pub const inTransit: K = K(69);
    pub const pending: K = K(70);
    pub const undone: K = K(71);
    pub const unpriced: K = K(72);
    pub const waived: K = K(73);
    pub const advanceUnits: K = K(74);
    pub const kind: K = K(75);
    pub const kg: K = K(76);
    pub const B: K = K(101);
    pub const COST_BASIS: K = K(102);
    pub const COST_MIN: K = K(103);
    pub const COST_RULE: K = K(104);
    pub const COUNTS: K = K(105);
    pub const COUNT_ON: K = K(106);
    pub const D: K = K(107);
    pub const Fq: K = K(108);
    pub const G: K = K(109);
    pub const INTRODUCTIONS: K = K(110);
    pub const LADDER: K = K(111);
    pub const LADDER_BY: K = K(112);
    pub const MARKET: K = K(113);
    pub const NOTES: K = K(115);
    pub const OPEN: K = K(116);
    pub const P: K = K(117);
    pub const PEOPLE: K = K(118);
    pub const PLACED: K = K(119);
    pub const PRICE: K = K(120);
    pub const PRICE_ENGINE: K = K(121);
    pub const PRICE_LOCK: K = K(122);
    pub const PRICE_LOCK_ON: K = K(123);
    pub const PRICE_SET: K = K(124);
    pub const PRODUCTS: K = K(125);
    pub const PROD_OPENING: K = K(126);
    pub const PROD_ORDER: K = K(127);
    pub const PROFILE_RULE: K = K(128);
    pub const PROFIT_RULE: K = K(129);
    pub const QUEUE_COMMITTED: K = K(130);
    pub const QUOTES: K = K(131);
    pub const R: K = K(132);
    pub const R0_NETWORK: K = K(133);
    pub const REWARD: K = K(134);
    pub const REWARD_OPEN: K = K(135);
    pub const RULES: K = K(136);
    pub const SHRINK_ATTRIB: K = K(137);
    pub const STATED_STOCK: K = K(138);
    pub const T: K = K(139);
    pub const T1: K = K(140);
    pub const T2: K = K(141);
    pub const T3: K = K(142);
    pub const TERMS: K = K(143);
    pub const TIER_OF: K = K(144);
    pub const TIER_RULE: K = K(145);
    pub const U: K = K(146);
    pub const V: K = K(147);
    pub const W: K = K(148);
    pub const _draft: K = K(149);
    pub const _lots: K = K(150);
    pub const a: K = K(151);
    pub const aRetail: K = K(152);
    pub const aWhole: K = K(153);
    pub const abnormalNote: K = K(154);
    pub const absorbed: K = K(155);
    pub const account: K = K(156);
    pub const ack: K = K(157);
    pub const acts: K = K(158);
    pub const add: K = K(159);
    pub const added: K = K(160);
    pub const adds: K = K(161);
    pub const admin: K = K(162);
    pub const advTotal: K = K(163);
    pub const afterLeak: K = K(164);
    pub const again: K = K(165);
    pub const against: K = K(166);
    pub const agreed: K = K(167);
    pub const align: K = K(168);
    pub const all: K = K(169);
    pub const alloc: K = K(170);
    pub const already: K = K(171);
    pub const amendKind: K = K(172);
    pub const amends: K = K(173);
    pub const amount: K = K(174);
    pub const anchorG: K = K(175);
    pub const anchorQ: K = K(176);
    pub const anchorX: K = K(177);
    pub const anchors: K = K(178);
    pub const answer: K = K(179);
    pub const append: K = K(180);
    pub const appended: K = K(181);
    pub const applied: K = K(182);
    pub const appoint: K = K(183);
    pub const approved: K = K(184);
    pub const ar: K = K(185);
    pub const arGross: K = K(186);
    pub const arList: K = K(187);
    pub const r#as: K = K(188);
    pub const ask: K = K(189);
    pub const asked: K = K(190);
    pub const assoc: K = K(191);
    pub const associate: K = K(192);
    pub const associates: K = K(193);
    pub const at: K = K(194);
    pub const attrib: K = K(195);
    pub const available: K = K(196);
    pub const averageCost: K = K(197);
    pub const avgDel: K = K(198);
    pub const b: K = K(199);
    pub const back: K = K(200);
    pub const bad: K = K(201);
    pub const balance: K = K(202);
    pub const band: K = K(203);
    pub const bands: K = K(204);
    pub const banned: K = K(205);
    pub const base: K = K(206);
    pub const basis: K = K(207);
    pub const before: K = K(208);
    pub const below: K = K(209);
    pub const best: K = K(210);
    pub const beyond: K = K(211);
    pub const big: K = K(212);
    pub const bigFrom: K = K(213);
    pub const bigShare: K = K(214);
    pub const bigger: K = K(215);
    pub const biggerShare: K = K(216);
    pub const blend: K = K(217);
    pub const boardBy: K = K(218);
    pub const boardSizes: K = K(219);
    pub const book: K = K(220);
    pub const booked: K = K(221);
    pub const booked_seq: K = K(222);
    pub const bound: K = K(223);
    pub const bulkExp: K = K(224);
    pub const buy: K = K(225);
    pub const buyRM: K = K(226);
    pub const buyUnits: K = K(227);
    pub const buyer: K = K(228);
    pub const buyers: K = K(229);
    pub const by: K = K(230);
    pub const byKey: K = K(231);
    pub const byProduct: K = K(232);
    pub const byRid: K = K(233);
    pub const c: K = K(234);
    pub const candy: K = K(235);
    pub const cap: K = K(236);
    pub const capped: K = K(237);
    pub const card: K = K(238);
    pub const cardNote: K = K(239);
    pub const cards: K = K(240);
    pub const cashRaw: K = K(241);
    pub const ceiling: K = K(242);
    pub const ceilingX: K = K(243);
    pub const centre: K = K(244);
    pub const changed: K = K(245);
    pub const claim: K = K(246);
    pub const claimId: K = K(247);
    pub const claimOf: K = K(248);
    pub const claimed: K = K(249);
    pub const clamp: K = K(250);
    pub const cleared: K = K(251);
    pub const close: K = K(252);
    pub const closed: K = K(253);
    pub const cls: K = K(254);
    pub const code: K = K(255);
    pub const cogs: K = K(256);
    pub const col: K = K(257);
    pub const collected: K = K(258);
    pub const collection: K = K(259);
    pub const cols: K = K(260);
    pub const commitUnits: K = K(261);
    pub const committed_at: K = K(262);
    pub const common: K = K(263);
    pub const completed_at: K = K(264);
    pub const concat: K = K(265);
    pub const conf: K = K(266);
    pub const contact: K = K(267);
    pub const contacts: K = K(268);
    pub const costBasis: K = K(269);
    pub const costPerKg: K = K(270);
    pub const costRule: K = K(271);
    pub const count: K = K(272);
    pub const counted: K = K(273);
    pub const counter: K = K(274);
    pub const counts: K = K(275);
    pub const cover: K = K(276);
    pub const coverDate: K = K(277);
    pub const coverDays: K = K(278);
    pub const coverFree: K = K(279);
    pub const coverGuard: K = K(280);
    pub const coverable: K = K(281);
    pub const creditCeilingRM: K = K(282);
    pub const creditDays: K = K(283);
    pub const creditUnits: K = K(284);
    pub const cross: K = K(285);
    pub const crossings: K = K(286);
    pub const cur: K = K(287);
    pub const currentStock: K = K(288);
    pub const customerRefunds: K = K(289);
    pub const cycles: K = K(290);
    pub const d: K = K(291);
    pub const d14: K = K(292);
    pub const d28: K = K(293);
    pub const d7: K = K(294);
    pub const dOn: K = K(295);
    pub const dSrc: K = K(296);
    pub const dated: K = K(297);
    pub const day: K = K(298);
    pub const days: K = K(299);
    pub const declined: K = K(300);
    pub const defRows: K = K(301);
    pub const defUnits: K = K(302);
    pub const defaultPO: K = K(303);
    pub const defaultProd: K = K(304);
    pub const defaultRM: K = K(305);
    pub const defaults: K = K(306);
    pub const delN: K = K(307);
    pub const delPerOrder: K = K(308);
    pub const deliv: K = K(309);
    pub const delivRaw: K = K(310);
    pub const delivered: K = K(311);
    pub const deliveredShare: K = K(312);
    pub const deliveryRM: K = K(313);
    pub const demand: K = K(314);
    pub const departed: K = K(315);
    pub const derived: K = K(316);
    pub const desk: K = K(317);
    pub const dflt: K = K(318);
    pub const dir: K = K(319);
    pub const direction: K = K(320);
    pub const dn: K = K(321);
    pub const does: K = K(322);
    pub const dots: K = K(323);
    pub const dow: K = K(324);
    pub const down: K = K(325);
    pub const draft: K = K(326);
    pub const drafted: K = K(327);
    pub const drift: K = K(328);
    pub const driftBooks: K = K(329);
    pub const due: K = K(330);
    pub const dues: K = K(331);
    pub const dv: K = K(332);
    pub const dynamic: K = K(333);
    pub const earlier: K = K(334);
    pub const early: K = K(335);
    pub const earned: K = K(336);
    pub const edit: K = K(337);
    pub const eff: K = K(338);
    pub const effEx: K = K(339);
    pub const elevate: K = K(340);
    pub const empty: K = K(341);
    pub const ends: K = K(342);
    pub const entries: K = K(343);
    pub const entry: K = K(344);
    pub const entryMoves: K = K(345);
    pub const error: K = K(346);
    pub const every: K = K(347);
    pub const exact: K = K(348);
    pub const expect: K = K(349);
    pub const f: K = K(350);
    pub const fallbackMargin: K = K(351);
    pub const fast: K = K(352);
    pub const fault: K = K(353);
    pub const fields: K = K(354);
    pub const fill: K = K(355);
    pub const filter: K = K(356);
    pub const find: K = K(357);
    pub const findIndex: K = K(358);
    pub const fingerprint: K = K(359);
    pub const first: K = K(360);
    pub const fits: K = K(361);
    pub const fixed: K = K(362);
    pub const flatMap: K = K(363);
    pub const floor: K = K(364);
    pub const floorCost: K = K(365);
    pub const floorEx: K = K(366);
    pub const floorTo: K = K(367);
    pub const floorX: K = K(368);
    pub const floors: K = K(369);
    pub const flour: K = K(370);
    pub const fold: K = K(371);
    pub const folded: K = K(372);
    pub const forEach: K = K(373);
    pub const forFriend: K = K(374);
    pub const forecast: K = K(375);
    pub const form: K = K(376);
    pub const free: K = K(377);
    pub const freightPerTrip: K = K(378);
    pub const freightRate: K = K(379);
    pub const frequent: K = K(380);
    pub const frequentPerMonth: K = K(381);
    pub const friend: K = K(382);
    pub const from: K = K(383);
    pub const fromLadder: K = K(384);
    pub const full: K = K(385);
    pub const fullPaid: K = K(386);
    pub const fullProvDays: K = K(387);
    pub const gHi: K = K(388);
    pub const gLo: K = K(389);
    pub const gap: K = K(390);
    pub const gaps: K = K(391);
    pub const gas: K = K(392);
    pub const gated: K = K(393);
    pub const gatedFriend: K = K(394);
    pub const geo: K = K(395);
    pub const get: K = K(396);
    pub const getTime: K = K(397);
    pub const getUTCDate: K = K(398);
    pub const getUTCDay: K = K(399);
    pub const gifts: K = K(400);
    pub const good: K = K(401);
    pub const goods: K = K(402);
    pub const goodwillRM: K = K(403);
    pub const grid: K = K(404);
    pub const gridFallback: K = K(405);
    pub const grossMargin: K = K(406);
    pub const habit: K = K(407);
    pub const habits: K = K(408);
    pub const hand: K = K(409);
    pub const handlingRM: K = K(410);
    pub const has: K = K(411);
    pub const held: K = K(412);
    pub const hi: K = K(413);
    pub const hide: K = K(414);
    pub const hideDays: K = K(415);
    pub const high: K = K(416);
    pub const history: K = K(417);
    pub const hol: K = K(418);
    pub const holVerifiedTo: K = K(419);
    pub const hold: K = K(420);
    pub const holdDays: K = K(421);
    pub const holidays: K = K(422);
    pub const hols: K = K(423);
    pub const how: K = K(424);
    pub const hurdle: K = K(425);
    pub const i: K = K(426);
    pub const ias2: K = K(427);
    pub const id: K = K(428);
    pub const imported: K = K(429);
    pub const incentive: K = K(430);
    pub const includes: K = K(431);
    pub const indexOf: K = K(432);
    pub const inn: K = K(433);
    pub const inputs: K = K(434);
    pub const intro: K = K(435);
    pub const introduced: K = K(436);
    pub const introducer: K = K(437);
    pub const introductions: K = K(438);
    pub const inventoriable: K = K(439);
    pub const isSalt: K = K(440);
    pub const iso: K = K(441);
    pub const item: K = K(442);
    pub const items: K = K(443);
    pub const join: K = K(444);
    pub const k: K = K(445);
    pub const key: K = K(446);
    pub const keys: K = K(447);
    pub const known: K = K(448);
    pub const ladder: K = K(449);
    pub const landed: K = K(450);
    pub const lapse: K = K(451);
    pub const lapseDays: K = K(452);
    pub const lapsed: K = K(453);
    pub const last: K = K(454);
    pub const lastRate: K = K(455);
    pub const late: K = K(456);
    pub const lateLong: K = K(457);
    pub const lateResetRepeat: K = K(458);
    pub const lateWindowDays: K = K(459);
    pub const latest: K = K(460);
    pub const lawStepped: K = K(461);
    pub const lead: K = K(462);
    pub const leadDays: K = K(463);
    pub const leadOf: K = K(464);
    pub const leak: K = K(465);
    pub const leakInfoFrom: K = K(466);
    pub const leakPct: K = K(467);
    pub const least: K = K(468);
    pub const ledgerKey: K = K(469);
    pub const ledgerStock: K = K(470);
    pub const left: K = K(471);
    pub const length: K = K(472);
    pub const lent: K = K(473);
    pub const less30: K = K(474);
    pub const level: K = K(475);
    pub const lift: K = K(476);
    pub const liftSince: K = K(477);
    pub const lifted: K = K(478);
    pub const light: K = K(479);
    pub const limit: K = K(480);
    pub const linkTo: K = K(481);
    pub const list: K = K(482);
    pub const live: K = K(483);
    pub const lo: K = K(484);
    pub const loan: K = K(485);
    pub const loanUnits: K = K(486);
    pub const loans: K = K(487);
    pub const localityFallback: K = K(488);
    pub const lock: K = K(489);
    pub const lockAge: K = K(490);
    pub const lockBase: K = K(491);
    pub const lockDays: K = K(492);
    pub const lockOn: K = K(493);
    pub const lockState: K = K(494);
    pub const locked: K = K(495);
    pub const lockedOn: K = K(496);
    pub const log: K = K(497);
    pub const long: K = K(498);
    pub const longLate: K = K(499);
    pub const lot: K = K(500);
    pub const lotDate: K = K(501);
    pub const lotFloor: K = K(502);
    pub const lotQty: K = K(503);
    pub const lots: K = K(504);
    pub const low: K = K(505);
    pub const lower: K = K(506);
    pub const loyalDays: K = K(507);
    pub const loyalOrders: K = K(508);
    pub const loyalWithinDays: K = K(509);
    pub const makerRequest: K = K(510);
    pub const map: K = K(511);
    pub const margin: K = K(512);
    pub const margin30: K = K(513);
    pub const marginDay: K = K(514);
    pub const marginPct: K = K(515);
    pub const marginShift: K = K(516);
    pub const marginX: K = K(517);
    pub const mark: K = K(518);
    pub const marked: K = K(519);
    pub const market: K = K(520);
    pub const marks: K = K(521);
    pub const markup: K = K(522);
    pub const markupCurve: K = K(523);
    pub const markupX: K = K(524);
    pub const max: K = K(525);
    pub const maxRm: K = K(526);
    pub const maxSize: K = K(527);
    pub const mean: K = K(528);
    pub const meanLot: K = K(529);
    pub const measured: K = K(530);
    pub const med: K = K(531);
    pub const medWas: K = K(532);
    pub const median: K = K(533);
    pub const memo: K = K(534);
    pub const method: K = K(535);
    pub const mg: K = K(536);
    pub const mid: K = K(537);
    pub const min: K = K(538);
    pub const minPerUnit: K = K(539);
    pub const minPoints: K = K(540);
    pub const minRm: K = K(541);
    pub const minSettled: K = K(542);
    pub const mine: K = K(543);
    pub const mix: K = K(544);
    pub const mode: K = K(545);
    pub const moneyRate: K = K(546);
    pub const more: K = K(547);
    pub const r#move: K = K(548);
    pub const moved: K = K(549);
    pub const movedAt: K = K(550);
    pub const movedOn: K = K(551);
    pub const movedUnits: K = K(552);
    pub const moves: K = K(553);
    pub const msgs: K = K(554);
    pub const multiples: K = K(555);
    pub const mv: K = K(556);
    pub const n: K = K(557);
    pub const name: K = K(558);
    pub const named: K = K(559);
    pub const need: K = K(560);
    pub const net: K = K(561);
    pub const never: K = K(562);
    pub const newBuyers: K = K(563);
    pub const newId: K = K(564);
    pub const newQty: K = K(565);
    pub const newTotal: K = K(566);
    pub const newest: K = K(567);
    pub const next: K = K(568);
    pub const nextRid: K = K(569);
    pub const none: K = K(570);
    pub const notes: K = K(571);
    pub const nrs: K = K(572);
    pub const nrsAt: K = K(573);
    pub const nrsBy: K = K(574);
    pub const nrsFixed: K = K(575);
    pub const nrsFloor: K = K(576);
    pub const num: K = K(577);
    pub const of: K = K(578);
    pub const off: K = K(579);
    pub const offRM: K = K(580);
    pub const offUnits: K = K(581);
    pub const oil: K = K(582);
    pub const ok: K = K(583);
    pub const old: K = K(584);
    pub const on: K = K(585);
    pub const onOpening: K = K(586);
    pub const onRows: K = K(587);
    pub const onTime: K = K(588);
    pub const onWay: K = K(589);
    pub const one: K = K(590);
    pub const oneOffWas: K = K(591);
    pub const only: K = K(592);
    pub const open: K = K(593);
    pub const opening: K = K(594);
    pub const openingRate: K = K(595);
    pub const operation: K = K(596);
    pub const order: K = K(597);
    pub const orderId: K = K(598);
    pub const orderKey: K = K(599);
    pub const orderShare: K = K(600);
    pub const ordered: K = K(601);
    pub const orders: K = K(602);
    pub const ordersDay: K = K(603);
    pub const out: K = K(604);
    pub const outside: K = K(605);
    pub const over: K = K(606);
    pub const overdueDays: K = K(607);
    pub const overstock: K = K(608);
    pub const oweRM: K = K(609);
    pub const oweUnits: K = K(610);
    pub const owed: K = K(611);
    pub const owedUnits: K = K(612);
    pub const owedWith: K = K(613);
    pub const owes: K = K(614);
    pub const p: K = K(615);
    pub const p25: K = K(616);
    pub const p75: K = K(617);
    pub const p90: K = K(618);
    pub const pOn: K = K(619);
    pub const pSrc: K = K(620);
    pub const pace: K = K(621);
    pub const paceActs: K = K(622);
    pub const pacePts: K = K(623);
    pub const paid: K = K(624);
    pub const paidOver: K = K(625);
    pub const pairs: K = K(626);
    pub const parent: K = K(627);
    pub const partner: K = K(628);
    pub const partners: K = K(629);
    pub const parts: K = K(630);
    pub const party: K = K(631);
    pub const passed: K = K(632);
    pub const pastTable: K = K(633);
    pub const paused: K = K(634);
    pub const pay: K = K(635);
    pub const payWin: K = K(636);
    pub const payload: K = K(637);
    pub const payments: K = K(638);
    pub const pct: K = K(639);
    pub const pend: K = K(640);
    pub const pendRows: K = K(641);
    pub const pendingUnits: K = K(642);
    pub const per: K = K(643);
    pub const perDay: K = K(644);
    pub const perMonth: K = K(645);
    pub const perOrder: K = K(646);
    pub const perUnit: K = K(647);
    pub const pin: K = K(648);
    pub const pinnedInMaster: K = K(649);
    pub const place: K = K(650);
    pub const placeholder: K = K(651);
    pub const places: K = K(652);
    pub const plain: K = K(653);
    pub const plan: K = K(654);
    pub const point: K = K(655);
    pub const points: K = K(656);
    pub const policy: K = K(657);
    pub const pop: K = K(658);
    pub const pr: K = K(659);
    pub const preOpening: K = K(660);
    pub const prepay: K = K(661);
    pub const presets: K = K(662);
    pub const price: K = K(663);
    pub const priceEx: K = K(664);
    pub const priceSet: K = K(665);
    pub const priced: K = K(666);
    pub const pricedSales: K = K(667);
    pub const prices: K = K(668);
    pub const priceset: K = K(669);
    pub const pricing: K = K(670);
    pub const prior: K = K(671);
    pub const problems: K = K(672);
    pub const prod: K = K(673);
    pub const prodOrder: K = K(674);
    pub const progress: K = K(675);
    pub const promRM: K = K(676);
    pub const promUnits: K = K(677);
    pub const proof: K = K(678);
    pub const pts: K = K(679);
    pub const purchases: K = K(680);
    pub const push: K = K(681);
    pub const q: K = K(682);
    pub const quality: K = K(683);
    pub const queueIt: K = K(684);
    pub const queued: K = K(685);
    pub const quiet: K = K(686);
    pub const quote: K = K(687);
    pub const quoteRate: K = K(688);
    pub const quotes: K = K(689);
    pub const r: K = K(690);
    pub const r2: K = K(691);
    pub const r3: K = K(692);
    pub const r3For: K = K(693);
    pub const r3Hurdle: K = K(694);
    pub const rare: K = K(695);
    pub const rareAfterDays: K = K(696);
    pub const rarePerMonth: K = K(697);
    pub const rate: K = K(698);
    pub const rate14: K = K(699);
    pub const rate28: K = K(700);
    pub const rateAsk: K = K(701);
    pub const rateHigh: K = K(702);
    pub const rateLow: K = K(703);
    pub const rateNow: K = K(704);
    pub const rates: K = K(705);
    pub const ratio: K = K(706);
    pub const raw: K = K(707);
    pub const rawDays: K = K(708);
    pub const reachDate: K = K(709);
    pub const reachDays: K = K(710);
    pub const reaches: K = K(711);
    pub const ready: K = K(712);
    pub const rec: K = K(713);
    pub const receivedPO: K = K(714);
    pub const recent: K = K(715);
    pub const recentDays: K = K(716);
    pub const recentShare: K = K(717);
    pub const recentUnits: K = K(718);
    pub const recorded: K = K(719);
    pub const recoverAbnormal: K = K(720);
    pub const recv: K = K(721);
    pub const recvUnits: K = K(722);
    pub const redate: K = K(723);
    pub const redeemable: K = K(724);
    pub const reduce: K = K(725);
    pub const referral: K = K(726);
    pub const refs: K = K(727);
    pub const refund: K = K(728);
    pub const refunds: K = K(729);
    pub const refused: K = K(730);
    pub const register: K = K(731);
    pub const registrationDependencies: K = K(732);
    pub const regular: K = K(733);
    pub const rej: K = K(734);
    pub const rejMove: K = K(735);
    pub const rel: K = K(736);
    pub const rename: K = K(737);
    pub const renames: K = K(738);
    pub const reorder: K = K(739);
    pub const reorderAt: K = K(740);
    pub const reorderUnits: K = K(741);
    pub const repaid: K = K(742);
    pub const repay: K = K(743);
    pub const repl: K = K(744);
    pub const replCost: K = K(745);
    pub const replace: K = K(746);
    pub const replay: K = K(747);
    pub const report: K = K(748);
    pub const request: K = K(749);
    pub const request_fingerprint: K = K(750);
    pub const resell: K = K(751);
    pub const reseller: K = K(752);
    pub const resource: K = K(753);
    pub const response: K = K(754);
    pub const restate: K = K(755);
    pub const retail: K = K(756);
    pub const retailExp: K = K(757);
    pub const retailTo: K = K(758);
    pub const revCollected: K = K(759);
    pub const revTotal: K = K(760);
    pub const reverse: K = K(761);
    pub const review: K = K(762);
    pub const reviewDays: K = K(763);
    pub const reviewMeasured: K = K(764);
    pub const revision: K = K(765);
    pub const reward: K = K(766);
    pub const rhythm: K = K(767);
    pub const rice: K = K(768);
    pub const ricejelly: K = K(769);
    pub const rids: K = K(770);
    pub const risk: K = K(771);
    pub const rm: K = K(772);
    pub const rmPerKm: K = K(773);
    pub const roadFactor: K = K(774);
    pub const rolls: K = K(775);
    pub const room: K = K(776);
    pub const roster: K = K(777);
    pub const round: K = K(778);
    pub const roundTo: K = K(779);
    pub const row: K = K(780);
    pub const rowKey: K = K(781);
    pub const rowNote: K = K(782);
    pub const rows: K = K(783);
    pub const rule: K = K(784);
    pub const rulePct: K = K(785);
    pub const rulePlaceholder: K = K(786);
    pub const rules: K = K(787);
    pub const run: K = K(788);
    pub const rung: K = K(789);
    pub const rungs: K = K(790);
    pub const s: K = K(791);
    pub const s053: K = K(792);
    pub const s208: K = K(793);
    pub const s234: K = K(794);
    pub const safety: K = K(795);
    pub const said: K = K(796);
    pub const sale: K = K(797);
    pub const sales: K = K(798);
    pub const salt: K = K(799);
    pub const sameDay: K = K(800);
    pub const sampleLoad: K = K(801);
    pub const sampleShare: K = K(802);
    pub const scale: K = K(803);
    pub const scaled: K = K(804);
    pub const score: K = K(805);
    pub const second: K = K(806);
    pub const selfUse: K = K(807);
    pub const selfUseLog: K = K(808);
    pub const set: K = K(809);
    pub const setOff: K = K(810);
    pub const setUTCDate: K = K(811);
    pub const settled: K = K(812);
    pub const settledOn: K = K(813);
    pub const settles: K = K(814);
    pub const share: K = K(815);
    pub const shares: K = K(816);
    pub const sheet: K = K(817);
    pub const shift: K = K(818);
    pub const short: K = K(819);
    pub const shortBy: K = K(820);
    pub const shortUnits: K = K(821);
    pub const shortfall: K = K(822);
    pub const shown: K = K(823);
    pub const shrink: K = K(824);
    pub const shrinkRate: K = K(825);
    pub const shrinkRaw: K = K(826);
    pub const shut: K = K(827);
    pub const side: K = K(828);
    pub const sig: K = K(829);
    pub const sigma: K = K(830);
    pub const sim: K = K(831);
    pub const since: K = K(832);
    pub const sinceLastDays: K = K(833);
    pub const sinceLot: K = K(834);
    pub const site: K = K(835);
    pub const siteOnly: K = K(836);
    pub const size: K = K(837);
    pub const sizes: K = K(838);
    pub const sizesBy: K = K(839);
    pub const slice: K = K(840);
    pub const slow: K = K(841);
    pub const small: K = K(842);
    pub const smallShare: K = K(843);
    pub const smallUpTo: K = K(844);
    pub const smaller: K = K(845);
    pub const sold: K = K(846);
    pub const soldUnits: K = K(847);
    pub const some: K = K(848);
    pub const sort: K = K(849);
    pub const sortBook: K = K(850);
    pub const spanFloorDays: K = K(851);
    pub const specialOrders: K = K(852);
    pub const specialRev: K = K(853);
    pub const spent: K = K(854);
    pub const splice: K = K(855);
    pub const split: K = K(856);
    pub const src: K = K(857);
    pub const st: K = K(858);
    pub const st2: K = K(859);
    pub const staged: K = K(860);
    pub const stale: K = K(861);
    pub const staleDays: K = K(862);
    pub const stand: K = K(863);
    pub const standDown: K = K(864);
    pub const start: K = K(865);
    pub const startFrom: K = K(866);
    pub const startsWith: K = K(867);
    pub const state: K = K(868);
    pub const stated: K = K(869);
    pub const statedStock: K = K(870);
    pub const statedStockBy: K = K(871);
    pub const step: K = K(872);
    pub const stock: K = K(873);
    pub const stockBasis: K = K(874);
    pub const stockCost: K = K(875);
    pub const stockCounted: K = K(876);
    pub const stockNote: K = K(877);
    pub const stood: K = K(878);
    pub const streak: K = K(879);
    pub const stream: K = K(880);
    pub const suggest: K = K(881);
    pub const sup: K = K(882);
    pub const supLost: K = K(883);
    pub const supLostRM: K = K(884);
    pub const supRecovGross: K = K(885);
    pub const supRecovNet: K = K(886);
    pub const supplierReceivable: K = K(887);
    pub const supply: K = K(888);
    pub const surplus: K = K(889);
    pub const switch: K = K(890);
    pub const t: K = K(891);
    pub const taken: K = K(892);
    pub const tap_fallback: K = K(893);
    pub const taper: K = K(894);
    pub const target: K = K(895);
    pub const tell: K = K(896);
    pub const tenOff: K = K(897);
    pub const tenureDays: K = K(898);
    pub const terms: K = K(899);
    pub const test: K = K(900);
    pub const then: K = K(901);
    pub const thin: K = K(902);
    pub const tier: K = K(903);
    pub const tierOf: K = K(904);
    pub const tierRule: K = K(905);
    pub const tiers: K = K(906);
    pub const time: K = K(907);
    pub const timePerOrder: K = K(908);
    pub const timed: K = K(909);
    pub const times: K = K(910);
    pub const to: K = K(911);
    pub const toFixed: K = K(912);
    pub const toGet: K = K(913);
    pub const toISOString: K = K(914);
    pub const toLowerCase: K = K(915);
    pub const toNext: K = K(916);
    pub const today: K = K(917);
    pub const took: K = K(918);
    pub const top: K = K(919);
    pub const trend: K = K(920);
    pub const trendRaw: K = K(921);
    pub const trim: K = K(922);
    pub const trips: K = K(923);
    pub const trueFloor: K = K(924);
    pub const twin: K = K(925);
    pub const txn: K = K(926);
    pub const txnPerDelivery: K = K(927);
    pub const r#type: K = K(928);
    pub const u: K = K(929);
    pub const uncosted: K = K(930);
    pub const uncounted: K = K(931);
    pub const undated: K = K(932);
    pub const under: K = K(933);
    pub const underFloor: K = K(934);
    pub const undo: K = K(935);
    pub const undoes: K = K(936);
    pub const unit: K = K(937);
    pub const unitCost: K = K(938);
    pub const unitShare: K = K(939);
    pub const units: K = K(940);
    pub const units14: K = K(941);
    pub const units28: K = K(942);
    pub const units30: K = K(943);
    pub const unitsPerMonth: K = K(944);
    pub const unsold: K = K(945);
    pub const unsoldFloor: K = K(946);
    pub const unstamped: K = K(947);
    pub const untaken: K = K(948);
    pub const untested: K = K(949);
    pub const up: K = K(950);
    pub const upTo: K = K(951);
    pub const r#use: K = K(952);
    pub const users: K = K(953);
    pub const usual: K = K(954);
    pub const v: K = K(955);
    pub const valueKg: K = K(956);
    pub const valueRM: K = K(957);
    pub const values: K = K(958);
    pub const vaultOutbox: K = K(959);
    pub const vaultReceipt: K = K(960);
    pub const verdict: K = K(961);
    pub const version: K = K(962);
    pub const wF: K = K(963);
    pub const wP: K = K(964);
    pub const wT: K = K(965);
    pub const wV: K = K(966);
    pub const waits: K = K(967);
    pub const walks: K = K(968);
    pub const wantBy: K = K(969);
    pub const warn: K = K(970);
    pub const was: K = K(971);
    pub const wasMoved: K = K(972);
    pub const wasPaid: K = K(973);
    pub const wasQty: K = K(974);
    pub const wasTotal: K = K(975);
    pub const wavg: K = K(976);
    pub const wavgBuy: K = K(977);
    pub const wavgBuyPrev: K = K(978);
    pub const way: K = K(979);
    pub const week: K = K(980);
    pub const weeks: K = K(981);
    pub const weights: K = K(982);
    pub const what: K = K(983);
    pub const when: K = K(984);
    pub const who: K = K(985);
    pub const whole: K = K(986);
    pub const wholesaleFrom: K = K(987);
    pub const why: K = K(988);
    pub const winBack: K = K(989);
    pub const winBackFloor: K = K(990);
    pub const window: K = K(991);
    pub const won: K = K(992);
    pub const wonBack: K = K(993);
    pub const worst: K = K(994);
    pub const writeOff: K = K(995);
    pub const writtenOff: K = K(996);
    pub const writtenOffOn: K = K(997);
    pub const writtenOffRM: K = K(998);
    pub const x: K = K(999);
    pub const y: K = K(1000);
    pub const young: K = K(1001);
    pub const zero: K = K(1002);
}
