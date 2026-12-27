//! Every key and word the engine's code names, written by tools/rustgen.mjs: a word's place here is its atom's number.

pub const WORDS: [&str; 2117] = [
    "", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__", "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
    "valueOf", "+10%", "+15%", "+20%", "+30%", "+5%", "+50%", "-10%", "-15%", "-20%", "-30%", "-5%",
    "-50%", "0.5", "1", "10", "12.5", "2.5", "20", "30", "4", "40", "5", "50",
    "7", "B", "COST_BASIS", "COST_MIN", "COST_RULE", "COUNTS", "COUNT_ON", "D", "Fq", "G", "INTRODUCTIONS", "LADDER",
    "LADDER_BY", "MARKET", "Median Price", "NOTES", "OPEN", "P", "PEOPLE", "PLACED", "PRICE", "PRICE_ENGINE", "PRICE_LOCK", "PRICE_LOCK_ON",
    "PRICE_SET", "PRODUCTS", "PROD_OPENING", "PROD_ORDER", "PROFILE_RULE", "PROFIT_RULE", "QUEUE_COMMITTED", "QUOTES", "R", "R0_NETWORK", "REWARD", "REWARD_OPEN",
    "RULES", "SHRINK_ATTRIB", "STATED_STOCK", "T", "T1", "T2", "T3", "TERMS", "TIER_OF", "TIER_RULE", "U", "V",
    "W", "_draft", "_lots", "a", "aRetail", "aWhole", "abnormalNote", "absorbed", "account", "ack", "acts", "add",
    "added", "adds", "admin", "advTotal", "advanceUnits", "afterLeak", "again", "against", "agreed", "align", "all", "alloc",
    "already", "amend", "amendKind", "amends", "amount", "anchorG", "anchorQ", "anchorX", "anchors", "answer", "append", "appended",
    "applied", "appoint", "approved", "ar", "arGross", "arList", "as", "ask", "asked", "assoc", "associate", "associates",
    "at", "attrib", "auto", "available", "averageCost", "avgDel", "b", "back", "bad", "balance", "band", "bands",
    "banned", "base", "basis", "bdr", "before", "below", "best", "beyond", "big", "bigFrom", "bigShare", "bigger",
    "biggerShare", "bkt", "blend", "boardBy", "boardSizes", "body", "book", "booked", "booked_seq", "bound", "bt", "bulkExp",
    "buy", "buyRM", "buyUnits", "buyer", "buyers", "by", "byKey", "byProduct", "byRid", "c", "cancelled", "cancelledOn",
    "candy", "cap", "capped", "card", "cardNote", "cards", "cash", "cashRaw", "ceiling", "ceilingX", "centre", "changed",
    "charAt", "charCodeAt", "claim", "claimId", "claimOf", "claimed", "clamp", "cleared", "close", "closed", "cls", "code",
    "cogs", "col", "collected", "collection", "cols", "commitUnits", "committed_at", "common", "completed_at", "concat", "conf", "conflicts",
    "contact", "contacts", "cost", "costBasis", "costPerKg", "costRule", "count", "counted", "counter", "counts", "cover", "coverDate",
    "coverDays", "coverFree", "coverGuard", "coverRM", "coverUnits", "coverable", "credit", "creditCeilingRM", "creditDays", "creditUnits", "cross", "crossings",
    "cur", "currentStock", "customer", "customerRefunds", "cycles", "d", "d14", "d28", "d7", "dOn", "dSrc", "date",
    "dated", "day", "days", "declined", "defRows", "defUnits", "defaultPO", "defaultProd", "defaultRM", "defaulted", "defaultedOn", "defaults",
    "delN", "delPerOrder", "delete", "deliv", "delivRaw", "delivered", "deliveredOn", "deliveredQty", "deliveredShare", "delivery", "deliveryRM", "demand",
    "departed", "derived", "desired", "desk", "dflt", "dir", "direction", "dn", "does", "dots", "dow", "down",
    "downstream", "draft", "drafted", "drift", "driftBooks", "due", "dues", "dv", "dynamic", "earlier", "early", "earned",
    "edit", "eff", "effEx", "elevate", "empty", "ends", "endsWith", "entries", "entry", "entryMoves", "error", "every",
    "exact", "expect", "expectedOn", "f", "fallbackMargin", "fast", "fault", "fields", "fill", "filter", "find", "findIndex",
    "fingerprint", "first", "fits", "fixed", "flatMap", "floor", "floorCost", "floorEx", "floorTo", "floorX", "floors", "flour",
    "fold", "folded", "forEach", "forFriend", "forecast", "form", "free", "freight", "freightPerTrip", "freightRate", "frequent", "frequentPerMonth",
    "friend", "from", "fromLadder", "full", "fullPaid", "fullProvDays", "gHi", "gLo", "gap", "gaps", "gas", "gated",
    "gatedFriend", "geo", "get", "getTime", "getUTCDate", "getUTCDay", "gifts", "given", "good", "goods", "goodwill", "goodwillRM",
    "grid", "gridFallback", "grossMargin", "habit", "habits", "hand", "handlingRM", "handover", "has", "held", "hi", "hide",
    "hideDays", "high", "history", "hol", "holVerifiedTo", "hold", "holdDays", "holidays", "hols", "how", "hurdle", "i",
    "ias2", "id", "imported", "inTransit", "incentive", "includes", "indexOf", "inn", "input", "inputs", "intro", "introduced",
    "introducer", "introductions", "inventoriable", "isSalt", "iso", "item", "items", "jln", "join", "k", "key", "keys",
    "kg", "kind", "kl", "known", "kpg", "ladder", "landed", "lapse", "lapseDays", "lapsed", "last", "lastRate",
    "late", "lateLong", "lateResetRepeat", "lateWindowDays", "latest", "lawStepped", "lead", "leadDays", "leadOf", "leak", "leakInfoFrom", "leakPct",
    "least", "ledgerKey", "ledgerStock", "left", "length", "lent", "less30", "level", "lift", "liftSince", "lifted", "light",
    "limit", "linkTo", "list", "listQty", "listRM", "live", "lo", "loan", "loanDay", "loanUnits", "loans", "localityFallback",
    "lock", "lockAge", "lockBase", "lockDays", "lockOn", "lockState", "locked", "lockedOn", "log", "long", "longLate", "lot",
    "lotDate", "lotFloor", "lotQty", "lots", "low", "lower", "loyal", "loyalDays", "loyalOrders", "loyalWithinDays", "makerRequest", "map",
    "margin", "margin30", "marginDay", "marginPct", "marginRM", "marginShift", "marginX", "mark", "marked", "market", "marks", "markup",
    "markupCurve", "markupX", "max", "maxRm", "maxSize", "mean", "meanLot", "measured", "med", "medQty", "medRM", "medWas",
    "median", "memo", "method", "mg", "mid", "min", "minPerUnit", "minPoints", "minRm", "minSettled", "mine", "mix",
    "mod", "mode", "moneyRate", "more", "move", "moved", "movedAt", "movedOn", "movedUnits", "moves", "msgs", "multiples",
    "mv", "n", "name", "named", "names", "need", "net", "never", "newBuyers", "newId", "newQty", "newTotal",
    "newest", "next", "nextRid", "none", "normalize", "note", "notes", "nrs", "nrsAt", "nrsBy", "nrsFixed", "nrsFloor",
    "num", "of", "off", "offRM", "offUnits", "oil", "ok", "old", "on", "onOpening", "onRows", "onTime",
    "onWay", "one", "oneOff", "oneOffWas", "only", "open", "opening", "openingRate", "operation", "order", "orderCode", "orderId",
    "orderKey", "orderShare", "ordered", "orders", "ordersDay", "out", "outside", "over", "overdueDays", "overstock", "oweRM", "oweUnits",
    "owed", "owedUnits", "owedWith", "owes", "p", "p25", "p75", "p90", "pOn", "pSrc", "pace", "paceActs",
    "pacePts", "padStart", "paid", "paidOn", "paidOver", "pairs", "parent", "partner", "partners", "parts", "party", "passed",
    "pastTable", "path", "paused", "pay", "payWin", "payload", "payments", "pct", "pend", "pendRows", "pending", "pendingUnits",
    "per", "perDay", "perMonth", "perOrder", "perUnit", "pin", "pinnedInMaster", "pj", "place", "placeholder", "places", "plain",
    "plan", "point", "points", "policy", "pop", "pr", "preOpening", "prepay", "presets", "price", "priceEx", "priceSet",
    "priced", "pricedSales", "prices", "priceset", "pricing", "prior", "problems", "prod", "prodOrder", "product", "progress", "promRM",
    "promUnits", "proof", "pts", "purchases", "push", "q", "qty", "quality", "queueIt", "queued", "quiet", "quote",
    "quoteRate", "quotes", "r", "r2", "r3", "r3For", "r3Hurdle", "rare", "rareAfterDays", "rarePerMonth", "rate", "rate14",
    "rate28", "rateAsk", "rateHigh", "rateLow", "rateNow", "rates", "ratio", "raw", "rawDays", "reachDate", "reachDays", "reaches",
    "ready", "rebate", "rebateKg", "rec", "receivedOn", "receivedPO", "receivedQty", "recent", "recentDays", "recentShare", "recentUnits", "recorded",
    "recoverAbnormal", "recv", "recvUnits", "redate", "redeemable", "reduce", "ref", "refKg", "referral", "refs", "refund", "refunds",
    "refused", "register", "registrationDependencies", "regular", "rej", "rejMove", "rel", "rename", "renames", "reorder", "reorderAt", "reorderUnits",
    "repaid", "repay", "repl", "replCost", "replace", "replay", "report", "request", "request_fingerprint", "resell", "reseller", "resource",
    "response", "restate", "retail", "retailExp", "retailTo", "rev", "revCollected", "revTotal", "reverse", "review", "reviewDays", "reviewMeasured",
    "revision", "reward", "rewardOf", "rhythm", "rice", "ricejelly", "rid", "rids", "risk", "rm", "rmPerKm", "road",
    "roadFactor", "rolls", "room", "roster", "round", "roundTo", "row", "rowKey", "rowNote", "rows", "rule", "rulePct",
    "rulePlaceholder", "rules", "run", "rung", "rungs", "rwdLoyal", "rwdRate", "rwdStep", "s", "s053", "s208", "s234",
    "safety", "said", "sale", "sales", "salt", "sameDay", "sampleLoad", "sampleShare", "scale", "scaled", "score", "second",
    "selfUse", "selfUseLog", "set", "setOff", "setUTCDate", "settle", "settled", "settledKg", "settledOn", "settledRM", "settles", "sg",
    "sgi", "share", "shares", "sheet", "shift", "short", "shortBy", "shortUnits", "shortfall", "shown", "shrink", "shrinkRate",
    "shrinkRaw", "shut", "side", "sig", "sigma", "sim", "since", "sinceLastDays", "sinceLot", "site", "siteOnly", "size",
    "sizes", "sizesBy", "slice", "slow", "small", "smallShare", "smallUpTo", "smaller", "sold", "soldUnits", "some", "sort",
    "sortBook", "spanFloorDays", "specialOrders", "specialRev", "spent", "splice", "split", "src", "sri", "st", "st2", "staged",
    "stale", "staleDays", "stand", "standDown", "start", "startFrom", "startsWith", "state", "stated", "statedStock", "statedStockBy", "status",
    "step", "stock", "stockBasis", "stockCost", "stockCounted", "stockNote", "stood", "streak", "stream", "suggest", "sup", "supLost",
    "supLostRM", "supRecovGross", "supRecovNet", "supplier", "supplierReceivable", "supply", "surplus", "switch", "t", "taken", "tap_fallback", "taper",
    "target", "tell", "tenOff", "tenureDays", "terms", "test", "then", "thin", "tier", "tierOf", "tierRule", "tiers",
    "time", "timePerOrder", "timed", "times", "tmn", "to", "toFixed", "toGet", "toISOString", "toLowerCase", "toNext", "toUpperCase",
    "today", "took", "top", "total", "trend", "trendRaw", "trim", "trip", "trips", "trueFloor", "twin", "txn",
    "txnPerDelivery", "type", "u", "uncosted", "uncounted", "undated", "under", "underFloor", "undo", "undoes", "undone", "unit",
    "unitCost", "unitShare", "units", "units14", "units28", "units30", "unitsPerMonth", "unpriced", "unsold", "unsoldFloor", "unstamped", "untaken",
    "untested", "up", "upTo", "use", "users", "usual", "v", "valueKg", "valueRM", "values", "vaultOutbox", "vaultReceipt",
    "verdict", "version", "wF", "wP", "wT", "wV", "waits", "waived", "walks", "wantBy", "warn", "was",
    "wasMoved", "wasPaid", "wasQty", "wasTotal", "wavg", "wavgBuy", "wavgBuyPrev", "week", "weeks", "weights", "what", "when",
    "who", "whole", "wholesaleFrom", "why", "winBack", "winBackFloor", "window", "won", "wonBack", "worst", "writeOff", "writtenOff",
    "writtenOffOn", "writtenOffRM", "x", "y", "young", "zero", "\n", " ", " (", " (R2 via ", " (R3 referred by ", " (book said ",
    " (lots ", " (missing on one side)", " (no lot in ", " (pending lot)", " (pending, undated)", " (sales ", " (the party of a row is `party`, not `customer`)", " A ROLL AND NOT A COUNT; COUNT_ON is untouched.", " AT COST, NO CHARGE.</b> Their margin on their own buying and resale reached the step of ", " AT COST, NO CHARGE.</b> Their salt bought at or above their own price, paid in full, reached ", " Median at ", " Median, which still follows lot cost",
    " a partner: pays their partner price, keeps every associate property", " a partner: they pay their partner price, their own schedule and never under COGS, on every book; they keep every associate property", " a statement username if they have none, kept for life, on the next free spare account where there is one", " a unit (", " against ", " against loan ", " already belongs to another party", " already handed over", " already has a first week filed", " amendment: what changed is a judgement, left for a person", " an associate: R2 and R3 credit reaches them, their credit cap moves from the retail one to the associate one, their turnover hurdles to the associate hurdle, and they leave the customer reward table for the network bench", " and ",
    " and hide ", " and move COUNT_ON.", " and settle it", " and settled by the reward, so it is cost and not revenue; it goes with ", " as ", " as a point on the map, about a kilometre, where its place was found", " at ", " at 1 unit, ", " at 1 unit: ", " at the higher cost", " at the limit of ", " beside what they say they sent",
    " board", " by the sales of ", " carries a delivery on ", " carries a one-off mark that is not one the desk makes", " carries no Median stamp at its size, so it counts nothing toward ", " carries no cash, units, total or price.", " carries no date; an amendment is dated the day it happened, not the day the order was agreed", " carries no fields to set", " carries no valid new quantity and total", " carries only its party, its words and ", " cash, ", " characters at most.",
    " count of ", " count toward ", " days back", " days from ", " days of cover", " days of cover, usual ", " days)", " delivery", " figure to ", " figure was set ", " for ", " for order ",
    " for the units that left unpaid", " free to ", " free unit ", " freight", " from ", " from the Book by hand, never cancel it", " from the book", " handed over to ", " in all, ", " in all, held", " in cash", " in cash ",
    " in the contact log", " in their first week (R3)", " inventory held ", " inventory to ", " is ", " is already a partner", " is already an associate", " is already on the roster", " is already settled", " is banned", " is cancelled; reviving it is a judgement, left for a person", " is dated ",
    " is handed over in full", " is in their first week from ", " is named by another row of this batch: two rows cannot share one rid", " is neither", " is not a % from ", " is not a customer on the roster", " is not a note or a delivery mark.", " is not a product on this book", " is not a product on this book: register it in PRODUCTS and PROD_ORDER (and give it a quote) before its rows fold", " is not a rename this fold takes", " is not an associate or a partner; loans are for associates and partners only", " is not an associate with a reward opening",
    " is not an edit this fold takes", " is not held per customer on this book", " is not on the roster", " is not on the roster, so there is nothing to rename", " is on that day at that figure, and the book keeps one row of it a day: ", " is on the book", " is under ", " is undone by hand", " is what it can still take", " is written into the desk's own code, which a fold never edits, so this rename is left for a hand fold", " it Received, on the book already, if you recorded it, or Not found", " it comes to: ",
    " it counts nothing toward ", " it owes: the same money booked by two roads is a judgement, left for a person", " landed on ", " less ", " market move ", " match, so the edit does not say which", " matches ", " more on its way, so it cannot come to ", " more would take it ", " moves to ", " must be on the roster and appointed on an associate kind to be made a partner", " names ",
    " names a book twice, and a trip carries one row a book", " names more than one customer, and a trip is one customer's", " names no product", " needs one approved, receipt- and outbox-matched Add ID in this batch", " never carries a rid; a mark names its lot as lot.", " normal, said and not priced", " not raised: no landed cost of salt on ", " now earns ", " now), so ", " of ", " of it is on its way already, received or waiting under Approve and not folded yet", " of it paid by their credit, the refunds of theirs the fold closes; nothing handed over yet.",
    " of it stays open.", " of its credit found no open refund of ", " of its open refunds is no longer owed; remove it in ledger/book.json", " of loan ", " of the refund", " of this is already their refund on this order: mark the refund paid instead", " on ", " on hand on ", " on it, because ", " on loan ", " on the ", " on the map",
    " on the map, about a kilometre each", " on the map: ", " on the roll, a difference of ", " on this order", " on this order, placed at ", " open refunds of ", " opens on ", " or in this batch", " order, ", " ordered", " over the Ceiling", " over the Ceiling of ",
    " owed, no other figure: record the handover and the cash apart", " owing", " paid ", " paid and ", " paid by their credit, nothing moved", " paid in cash, order ", " paid in money, so no more of it is taken back here", " paid on ", " paid then, ", " parties", " party", " past the ",
    " payable back to the customer", " payable back to the customer.", " plus ", " price", " raised ", " reached this row after the payment was measured (", " received in cash at the handover, recorded on the desk, order ", " refund to ", " rows", " rows: one trip, one delivery, on one row", " sent against their account is booked on this order's row and not folded yet, so this claim would pay it twice: answer it once the fold lands", " settled in kind",
    " shrink", " sits after ", " spans more than one date, and a trip is one day's", " stand", " still owed on this order", " still owing after payments already on their way.", " still owing on ", " stood down as an associate on ", " their sales have earned after clearings already on their way.", " they recorded is waiting to be received, not ", " they say they sent is waiting to be received here, not ", " this row was booked under is already on the book",
    " times the COGS Floor) from ", " to ", " to +", " to the nearest ", " to the roster (the directory is not touched)", " to the roster as ", " to the roster as their resell account, which holds what they buy to sell on", " under ", " under the Floor", " under the Floor of ", " unit", " unit ",
    " unit / ", " unit already moved, which contradicts itself: restate qty by Modification for what moved, then cancel the remainder", " unit already received, which contradicts itself: restate qty by Modification for what arrived, then cancel the remainder", " unit at ", " unit cannot be defaulted on", " unit earned and ", " unit for ", " unit handed over as goods, so no more is taken back here", " unit handed over that this order never said: record the handover and the cash apart", " unit is not a size on their board, so there is no card at it", " unit moved → ", " unit on ",
    " unit received, not ", " unit reward, ", " unit to ", " unit, ", " unit, not ", " unit, so it cannot be recorded as a supplier default: a default means nothing arrived. Restate the quantity by Modification for what did arrive, then default the remainder", " unit, so it cannot be set", " unit, so no price can be set on it", " unit, so no price can be set on it: accept it at theirs", " unit. Give a reason and it stands as a one-off.", " units", " units at ",
    " units with ", " units)", " unsold", " until that lands", " via ", " was given under their own price since the last reward (his information only).", " was refused by the native fold plan; this trade remains staged until its registration can be applied", " was refused, so this one waits with it", " was refused: ", " was settled in kind", " wherever the book holds the code, after every other row in this batch; notes and history keep the old code", " wherever the book names it",
    " with ", " with its note", " with the same date, size and total is already on the book", " with the same party, date, size and total, marked so at entry on his word", " without being cancelled: clear the date, or cancel the row with it", " would pay it past what it owes", "\"", "#c5a059", "#d8c79c", "#e4e9ec", "%", "% ",
    "% above usual)", "% for money on credit", "% lift", "% of the next, ", "% off", "% over", "% to +", "'s ", "'s delivery, or with their next salt order where that has gone", "'s delivery, or with their next salt order where that has gone.", "'s first week, ", "'s orders placed in the ",
    "'s reward", "'s reward step once paid in full.", "'s reward: their orders placed in it count toward ", "'s step", "'s step once paid in full", "(cleared)", "(unset)", ")", ") names no row", ") with ", "), by ", "+",
    ",", ", ", ", ...", ", 1 unit to ", ", acknowledged", ", against the account (claim ", ", an order of ", ", and ", ", before it was agreed on ", ", but ", ", by ", ", carrying its one delivery",
    ", covered by ", ", delivery ", ", difference ", ", end buyer ", ", expected ", ", for ", ", held at nought or under: margin a day fell two weeks running while the move was up", ", hiding ", ", his reason: ", ", in the old unit (-1 to +1), so ", ", is before the order's day, ", ", its delivery on another row",
    ", its first handover, so the row moves from ", ", leaving ", ", moving 5 a day towards ", ", not ", ", nothing paid, nothing moved", ", nothing paid, nothing moved (order ", ", of ", ", of the ", ", of which ", ", on ", ", on behalf of a friend", ", order ",
    ", outside the band: ", ", outside their first week from ", ", paid in full. Raised by the fold at ", ", paid past what the row comes to", ", pending and undated", ", priced at ", ", recorded ", ", returned ", ", returned on ", ", set off as credit on ", ", settling it", ", so ",
    ", so it comes off the row's cash; the order owes it", ", so it counts nothing for ", ", so it counts toward ", ", so its figures are not amended", ", so nothing on it is taken back", ", so the sale is dated that day or after", ", so there is no card", ", so there is no row for this to amend", ", so this one is dated that day or after", ", so this would be a replay", ", the associate's resale account, where an R2 books since v611", ", the day it was agreed, from the entry",
    ", the day their sales start to count.", ", the landed cost that day, as a gift, so it is cost and not revenue; it goes with ", ", the rest left open", ", their customer ", ", then ", ", to be delivered", ", to collect", ", wanted by ", ", what was paid is kept as the price moves", ", where a new customer starts", ", which ", ", which already found it short, so the stated inventory stands",
    ", which stands on ", ", which the book no longer owes", ", with their first written-off sale, and earns no more reward.", "-", "-R", "-i", ".", ". ", ". A COUNT AND NOT A ROLL, so COUNT_ON.", ". Demand and stock add nothing.", ". Give a reason and it stands as a one-off.", ". His reason: ",
    ". Nothing paid and nothing handed over yet.", ". Raised by the fold at ", "/all/maker/inputs/nonrev", "/all/maker/inputs/plan", "/all/maker/inputs/targets", "0", "0.188693626", "00", "0000", "01", "03566", "1 stands",
    "1 unit", "1.0000", "1.83023", "100", "110", "120", "130", "140", "150", "2026-07-28", "2026-08-06", "2026-10-18T17:30:00Z",
    "2026-10-21", "2026-11-12T20:05:00Z", "2026-11-13", "2026-11-16", "2026-11-29", "2026-12-18", "2026-12-21", "2026-12-22", "9", "90", "93203473", "9999",
    ":", ": ", ": a loss of ", ": a new row needs a note", ": cash ", ": pays their partner price", ": record the handover, then the cash", ": the ", ": the difference the correction states", ": the sort is not a permutation of its input", ": to ", "; ",
    "; a count of this product came in this batch and stands, so the figure that now stands is ", "; cash (unset) to ", "; it moves no cash and is a cost of the loan", "; it moves no stock and no cash", "; pace ", "; remove ", "<b>LOYALTY UNIT: 1 UNIT OF SALT TO ", "<b>REWARD UNIT: 1 UNIT OF SALT TO ", "?", "A", "A clearing by their sales is dated on or after ", "A contact row carries its kind, its day and its moment.",
    "A customer's reward is not redeemed: only an associate's is.", "A delivery mark", "A delivery mark says something: on time, quality, units short or a note.", "A departed party's reward waits until they return.", "A follow-up day is a real date in YYYY-MM-DD.", "A note", "A note is text of ", "A note needs its words.", "A repayment is in cash or goods, or cleared by their sales.", "ADDID", "AMEND", "APPOINT",
    "Absorbed is 0 by definition at full attribution.", "Add ", "Ambassador", "Amend ID: re-key ", "Amended ", "Amended after Accept for order ", "Amendment", "Answer", "Associate", "BORROW", "BUY", "BUY ",
    "Bandar", "Batu", "Borrowed ", "Bukit", "Buy ", "CJ4-OKR", "CLEAR BY SALES", "CM6-HCM", "COGS", "COUNT", "COUNT ", "COUNTED AT ",
    "CREDIT SHORT on ", "Cancellation", "Cancellation on ", "Cancelled", "Cash received at the handover, recorded on the desk, order ", "Choose a party on the roster, by its own code and not a resale account's.", "Choose a purchase lot the book holds.", "Choose an open loan.", "Cleared ", "Close", "Closed at ", "Completed",
    "Correction", "Correction on ", "DELIVERY MARK on ", "Default", "Delivered", "Delivery of ", "Desk entry", "EDIT", "Expat", "Fold-raised unit", "Fulfilment", "GIFT",
    "Give ", "Gold", "Hand fold", "Handover", "Held", "IAS 2.11 costs of purchase include transport and handling directly attributable to acquisition; rate and basis both stated by him 27 Aug 2026", "IAS 2.16(a) abnormal amounts of wasted materials are expensed in the period incurred", "IAS 2.16(d) selling costs are excluded from the cost of inventories; 10 stated by him 27 Aug 2026, replacing the 50 v373 flagged as never derived", "IAS 38.69 advertising and promotional costs are expensed as incurred", "In-Kind", "Invalid Date", "Jalan",
    "Kampung", "LEND", "LOSS", "LOSS ", "LOST SALE ", "Lent ", "Locked on the first oil lot, the day it landed.", "Lowered ", "Loyal", "MARK PAID the ", "Make ", "Mark paid: the ",
    "Median ", "Modification", "Modification on ", "NFC", "NFD", "NOTE on ", "New", "No longer outside its price, so the one-off mark comes off this row.", "Note on ", "ONE delivery, to a customer who does not collect. NOT CHARGED since 06 Sep 2026, his instruction: the oil floor at 50 units had climbed over his stated 450 on the 10 of delivery alone, and his answer was to remove the delivery cost, so a delivered order carries the collected floor and no more", "On time is yes or no.", "Once that is folded, answer",
    "One-Time", "One-off: ", "Only a cash loan to an associate or a partner is cleared by their sales.", "Open", "Open · Advance", "Open · Deferred", "Ordered on the statements site, order ", "Out with no sale: ", "PARTNER", "PARTNER ", "PLACE", "PLACE ",
    "Paid", "Paid on the statements site against the account, by ", "Paid on the statements site, order ", "Partial", "Payment", "Payment of ", "Pending", "Place ", "Platinum", "Quality is a whole number from 1 to 5.", "R1", "R2",
    "R3", "R3 by join link: ", "R3: ", "RE-LOCKED v244 on the same 28 Jul lot, at the 06 Aug count. The lot has not changed; ", "REDEEM", "REGISTER", "REMOVE the ", "RENAME", "RENAME ", "REPAY", "RETIRED AS A STATED FIGURE (v503, his instruction of 07 Sep 2026): freight is typed on each lot as `freight`, and pxFreightRate() reads it per unit; this stands at 0 as the fallback for a book with no typed freight", "ROLLED AT ",
    "Re-anchor the Median: ", "Rebate offset ", "Receipt", "Redeem ", "Refund due", "Regular", "Remove the ", "Repaid ", "S", "SA5-BTR", "SELL", "SELL ",
    "SET THE BOARD for ", "SP7-PUD", "STALE ", "STALE refund on ", "Salt Admin entry", "Sell ", "Set ", "Set off as credit on ", "Silver", "Site order", "Stock count: ", "Sungai",
    "Supplier, Friends and Family", "Switch the market off: demand and stock add nothing to the ", "Switch the market on: demand and stock add again from the next publish", "Switched off: demand and stock add nothing. Median ", "Switched off: every price is on the plain Median.", "T00:00:00+08:00", "T00:00:00Z", "T4", "THEIR % ", "TIER", "Taken back after Accept for order ", "Taman",
    "That lot was bought from another vendor. Mark it from that vendor's page.", "The loan no longer exists.", "The lots on the book could not be read, so the mark could not be checked.", "The market move starts on ", "The new code already holds a vault entry. Resolve it on Desk first.", "The reward is already spent or reserved by another input awaiting its fold.", "These numbers are the unlocked path\u{2019}s own output, captured rather than hand-computed: ", "This amendment kind is retired or unsupported.", "This associate has no reward opening on the book.", "This associate stood down on ", "This book has no configured reward.", "This book states no step.",
    "This clears ", "This repays ", "Tier I", "Tier II", "Tier III", "Titanium", "Undelivered", "Units short is a figure from nothing up to the lot's units.", "Unpaid", "Unpriced", "Withdrawn on the statements site by ", "Within the minute its order hears of the book: then answer",
    "[", "[object Map]", "[object Object]", "[object Set]", "\\", "]", "_of", "a ", "a % entry names no customer", "a Counter trade names a party not on the book and has no server-verified Add ID dependency", "a Median point names its size, its price and its multiple", "a cancelled row is undone by hand",
    "a collection carries no delivery charge", "a dated row sits after an undated one", "a defaulted row is undone by hand", "a fixed ", "a follow-up day", "a line of a trip whose other line an order already names", "a lot that has received ", "a market edit names its book, its day and its moment", "a payment they recorded is still waiting for its row: receive that first", "a payment they say they sent waits on this order: answer it first", "a payment they say they sent waits on this order: answer it first, Received or Not found", "a place entry names no party",
    "a point", "a practice order is handed over and paid on the Counter alone", "a purchase", "a real total was set", "a refund marked paid needs the day it went back (YYYY-MM-DD)", "a rejected cash payment waits on this order: offer it again first", "a rejected handover waits on this order: offer it again, or mark it Not needed, first", "a repayment is in cash or goods, or cleared by sales; ", "a reward or loyalty unit the fold raised", "a row for ", "a sale is dated 21 Oct 2026 or after", "a sale is dated at most ",
    "a sale nothing has been handed over on cannot default: cancel it instead", "a sale of theirs on the book", "a sale paid in full has nothing to default on", "a sale with no customer", "a second order beside ", "a stream or a downstream without an associate credits nobody", "a test account", "a trip is the desk's own id on a sale, never ", "above", "acknowledged", "add-id", "addid",
    "addrVault", "agreed, nothing moved", "agreedOn", "align|", "amber", "amend the order to another figure first", "amend-id", "an associate needs a stream, R2 or R3, to say how the credit reaches them", "an earlier amendment of this order is not on the book yet: wait for it to land", "an earlier amendment of this order is waiting to be drafted", "an earlier order of theirs now counts nothing at or under the day's Median, so this one no longer reaches the step", "an expected day is a lot's, never a sale's",
    "an older sale's order changes on the book, not here", "an older sale's order changes on the book, not here: record the handover and the cash apart", "an order already names it (", "an undo puts back figures, never the way", "anchor", "another live sale shares its key", "another row of trip ", "another sale, cancelled, shares its key", "append ", "append to ", "append to loans as borrowed in: it lands on the inventory and is owed back in kind", "append to loans as cash borrowed in: it moves the cash flow, not the inventory, and is owed back in cash",
    "append to loans as cash lent out: it moves the cash flow, not the inventory, and is owed back in cash", "append to loans as lent out: it leaves the inventory and is owed back in kind", "append to lostDemand; touches no stock and no cash", "append to selfUseLog; it draws stock and books no revenue", "append to selfUseLog; it is dated on or before the ", "appoint ", "are not correctable fields", "as booked", "assumed", "at or under the day's Median at its size", "back from", "back to",
    "bandar", "barter", "baru", "base ", "batu", "before ", "boolean", "borrowed from ", "bottom", "bought once, no history, and the full term assumed", "bucket", "bukit",
    "buyPlusPct", "by ", "by,side,why", "canc", "cancel", "cancelled order", "cancelled order ", "cancelling this lot would leave it carrying ", "cancelling this row would leave it carrying ", "cannot be recorded against it: revive it by Correction first, or record the movement on the row that actually carries it", "carried the book; best price on the desk", "cash at the counter",
    "change", "change it to another figure, or change that sale instead", "clearing by their sales", "code,id", "collect", "complete", "consistent mid", "correct ", "corrected", "cover|", "credit set off: ", "ct",
    "dan", "date the pending row ", "de", "def", "deliver", "delivery ", "demand +", "di", "done", "drift|", "dropped the old figure: ", "dueMoney",
    "dueStock", "dyn|", "engine", "every tier is the same size", "every unit is handed over already: record the cash with Paid", "expectedRevision", "extras", "false", "fewer than two quoted tiers", "file ", "file a delivery mark on ", "file a note on ",
    "file no first week for ", "from ", "function", "gift", "give ", "good record", "goods ", "green", "habit|", "handed over ", "handed over and paid", "handed over and paid hands over the whole order, ",
    "handed over and paid takes the ", "imp-", "import", "in", "in from", "inkind", "inventory", "is not a correctable field", "is not drafted yet", "it", "it counts once more", "it does not set what undoing that move sets",
    "it names no code", "it names no step", "it names the row's figures in a shape the desk does not make", "its first handover moves its row to ", "its lot, on time, quality and units short", "its order carries no Median stamp at its size, which counts nothing for a partner", "its order sits at or under the day's Median, which counts nothing for a partner", "its order sits under the day's Median, which counts nothing for a partner's order for a friend", "its payment was undone or the order cancelled", "its payment was undone, or its order was changed or cancelled", "its pending row ", "its row already shows ",
    "its trip's ", "iv", "jalan", "kampung", "keep", "keeps the figure it held", "key ", "kuala lumpur", "l", "large and regular", "latestCogs", "leak is now carried in the price and nothing is absorbed. Effective cost 53.19 to 60.01. ",
    "lent to ", "level|", "loan ", "loan:", "look", "loss", "loss: ", "lostDemand", "lotMark", "loyalty", "loyalty unit for ", "loyalty unit: ",
    "make ", "mark the ", "marketOff", "marketOn", "market|", "modified", "money is already on its way to this row: decide it before taking any back", "money is already on its way to this row: decide it before undoing a move", "money is on its way to this order, so its cash hold stands", "money, a Correction or a yes is on its way to it", "move ", "move the statement account to the new code, its username unchanged, with any place override and the suite's fixtures",
    "movesOf: not a plan built by planBatch", "mukim", "nameless", "neutral", "new", "newest lot", "no date", "no demand measured", "no floor is known at ", "no loan ", "no open refund of ", "no rid",
    "no row on the book matches ", "no size or goods to carry", "no tier is held or proposed for them on ", "non-revenue", "nonrev", "not a sale", "not set", "not stated", "nothing", "nothing has been booked on this row since it was entered", "nothing is owed on this order: record the handover alone", "nothing they recorded is waiting to be received here",
    "nothing was handed over, so there is nothing to close at: cancel it instead", "nowhere", "null", "number", "object", "occasional mid", "on ", "on the old scale", "one row of trip ", "one-off", "only a customer is brought in", "only the newest move on a row is undone, and that is no longer the move asked for",
    "order ", "out to", "over 14 days of cover", "oweMoney", "oweStock", "paid ", "paid ahead of delivery", "paid late", "paid very late", "pair", "part", "part of this order is handed over already: record the rest as Handed over, then Paid",
    "partial", "partner is true or absent", "partner: ", "partyNote", "payhand", "pekan", "pendingt", "period", "petaling jaya", "placed", "prompt", "pxCost|",
    "rare and large", "re-anchor the ", "re-key ", "received", "record the ", "record the handover without closing, or amend the order to another figure first", "recording", "red", "redeem", "refund payable: ", "refundPaid", "refundRemove",
    "rejected", "remove the ", "repaid by ", "repaid to ", "repayment", "repays ", "repeat", "restate ", "restated", "reward opening: ", "reward unit: ", "reward:",
    "rm100", "rm110", "rm120", "rm130", "rm140", "rm150", "rm90", "roll the shelf by ", "rule|", "sample", "say how much cash was taken", "say how much was received",
    "say what is lowered: what is paid, what is handed over, or both", "say why, in one line of 3 to 120 characters, with no < or >", "section", "seksyen", "seri", "set ", "set the stated ", "shorts", "size ", "small and often", "small and rare", "so ",
    "soft", "start ", "stated by him 24 Aug 2026", "stays on the Median Price at 0%", "still owing money or goods", "stock +", "stock count", "string", "suggest|", "sungai", "switch the ", "taman",
    "that change is undone by hand", "that change on a site order is undone by hand", "that change was booked before a change said what it replaced, so it is undone by hand", "that claim of theirs is not waiting any more: look again", "that claim was filed not found, and its row with it: it cannot be received now", "that is more than the ", "that is what the order already holds", "that is what the order already says", "that is what the order already says was handed over", "that step moved nothing", "the ", "the % entry for ",
    "the 1 unit", "the account has no username", "the approved Add ID ", "the book could not be read, so the cash hold stands: try again in a minute", "the cash is still being recorded: try again in a minute", "the corrected row would be cancelled AND carry ", "the corrected row would be cancelled on ", "the corrected row would carry a cancelled-on date of ", "the correction on ", "the customer", "the date cannot be cleared: money or stock has moved against this row, and an undated row reads as pending, which a row with movement is not", "the day of the sale cannot be after today",
    "the day of the sale is a date", "the day was not read, so paid in advance after lateness cannot be decided: try again in a minute", "the default ask, and the price the curve is fitted to", "the delivery charge has to be a figure from nothing", "the desk", "the expected day, ", "the floor", "the fold has no day to start it", "the goods' price has to be a figure above nothing", "the half of the leak that is samples, testers and advertising", "the lock was deleted, pxCost() run fresh at attrib 1, and the result written back here. ", "the lot is on order and nothing has arrived",
    "the lot would be cancelled, so it has no expected day to set: an expected day is for a lot still to arrive", "the lot would be never delivered, so it has no expected day to set: an expected day is for a lot still to arrive", "the lot would be wholly received, so it has no expected day to set: an expected day is for a lot still to arrive", "the lot's goods moved since it was measured (", "the mirror is being seeded: try again in a minute", "the modification on ", "the newest lot of it came in on ", "the one-off mark on this correction is not one the desk makes", "the order and its row do not agree yet: wait for the Desk to catch up, then try again", "the order has a move the book has not heard yet: wait for it to land", "the order has a payment the book has not heard yet: wait for it to land", "the order is now under their price",
    "the order is still open, so its cash hold stands", "the order was closed at what was handed over, so its size stays; amend the price or the delivery", "the order's cost follows its quantity", "the order's row is not on the book", "the order's row is not on the book yet: wait for it to land", "the price has to be a figure above nothing", "the pricing snapshot carries no cards yet: the next re-seed brings them", "the reason is one line of 3 to 120 characters, with no < or >", "the rid ", "the row", "the row at ", "the row carries no date and the entry typed none; every row on the ledger is dated (v487)",
    "the row has ", "the row holds only ", "the row its first handover redates is not on the book, so there is no row for this to amend", "the row no longer holds that handover", "the row no longer holds that payment", "the row owes ", "the row's goods moved since it was measured (", "the row's money moved since it was measured (", "the share of orders delivered rather than collected; four in five come and collect", "the site's orders were not read, so paid in advance cannot be decided: try again in a minute", "the size cannot go under the ", "the size has to be a figure above nothing",
    "the take-back on ", "the take-back was refused: ", "the trip id is not one the desk mints", "the undo changed since it was read: read the order again", "the undo on ", "the undo was refused: ", "the undo was refused: it does not set what undoing that move sets", "the undo was refused: the row already says what undoing that move sets", "the units handed over have to be a figure from zero to the ", "the way is collect or deliver", "their credit is paid on this row and is not taken back here", "their friend price",
    "their newest salt sale is dated ", "their next salt handover once ", "their order that day (", "their partner price", "their price at ", "there is no such row", "these rows name more than one trip", "they were paused that day (", "this lot has received ", "this lot is already a supplier default, so it cannot take a payment or a receipt: restate it by Correction first if it was marked in error", "this only takes back: a payment or a handover is recorded as it arrives", "this order",
    "this order is ", "this order is written off: nothing is handed over or paid on it", "this row is already cancelled, so ", "tierAt|", "tierset", "tight", "to ", "took the observed rate from 16.19% to 18.87%, and SHRINK_ATTRIB went to 1, so the whole ", "trade", "trail", "trip ", "true",
    "two live sales of one day and figure, which no order can tell apart (with s053)", "two live sales of one day and figure, which no order can tell apart (with s208)", "undefined", "undelivered", "unknown collection ", "unpaid", "unread", "unsoldFloor|", "until", "vault", "waiting", "walkTo|",
    "was rejected", "way ", "what a stranger is quoted, the least any customer but a partner pays", "what changed is the leak behind it and the attribution in front of it. The 33.14 count ", "what is paid and what is handed over are figures from nothing", "what they owe moved since this cash was taken: nothing was recorded", "what was paid is kept as the price moves", "with no Median stamp at its size", "without the % unit", "would be a replay: the rid ", "writeoff", "written off",
    "yellow", "{", "|", "|before", "}",
];
/// Their places in the order of their bytes, for the look up while compiling.
pub static ORDER: [u16; 2117] = [
    0, 1026, 1027, 1028, 1029, 1030, 1031, 1032, 1033, 1034, 1035, 1036, 1037, 1038, 1039, 1040, 1041, 1042, 1043, 1044, 1045, 1046, 1047, 1048,
    1049, 1050, 1051, 1052, 1053, 1054, 1055, 1056, 1057, 1058, 1059, 1060, 1061, 1062, 1063, 1064, 1065, 1066, 1067, 1068, 1069, 1070, 1071, 1072,
    1073, 1074, 1075, 1076, 1077, 1078, 1079, 1080, 1081, 1082, 1083, 1084, 1085, 1086, 1087, 1088, 1089, 1090, 1091, 1092, 1093, 1094, 1095, 1096,
    1097, 1098, 1099, 1100, 1101, 1102, 1103, 1104, 1105, 1106, 1107, 1108, 1109, 1110, 1111, 1112, 1113, 1114, 1115, 1116, 1117, 1118, 1119, 1120,
    1121, 1122, 1123, 1124, 1125, 1126, 1127, 1128, 1129, 1130, 1131, 1132, 1133, 1134, 1135, 1136, 1137, 1138, 1139, 1140, 1141, 1142, 1143, 1144,
    1145, 1146, 1147, 1148, 1149, 1150, 1151, 1152, 1153, 1154, 1155, 1156, 1157, 1158, 1159, 1160, 1161, 1162, 1163, 1164, 1165, 1166, 1167, 1168,
    1169, 1170, 1171, 1172, 1173, 1174, 1175, 1176, 1177, 1178, 1179, 1180, 1181, 1182, 1183, 1184, 1185, 1186, 1187, 1188, 1189, 1190, 1191, 1192,
    1193, 1194, 1195, 1196, 1197, 1198, 1199, 1200, 1201, 1202, 1203, 1204, 1205, 1206, 1207, 1208, 1209, 1210, 1211, 1212, 1213, 1214, 1215, 1216,
    1217, 1218, 1219, 1220, 1221, 1222, 1223, 1224, 1225, 1226, 1227, 1228, 1229, 1230, 1231, 1232, 1233, 1234, 1235, 1236, 1237, 1238, 1239, 1240,
    1241, 1242, 1243, 1244, 1245, 1246, 1247, 1248, 1249, 1250, 1251, 1252, 1253, 1254, 1255, 1256, 1257, 1258, 1259, 1260, 1261, 1262, 1263, 1264,
    1265, 1266, 1267, 1268, 1269, 1270, 1271, 1272, 1273, 1274, 1275, 1276, 1277, 1278, 1279, 1280, 1281, 1282, 1283, 1284, 1285, 1286, 1287, 1288,
    1289, 1290, 1291, 1292, 1293, 1294, 1295, 1296, 1297, 1298, 1299, 1300, 1301, 1302, 1303, 1304, 1305, 1306, 1307, 13, 14, 15, 16, 17,
    18, 1308, 1309, 1310, 1311, 1312, 1313, 1314, 1315, 1316, 1317, 1318, 1319, 1320, 1321, 1322, 1323, 1324, 1325, 1326, 1327, 1328, 1329, 1330,
    1331, 1332, 1333, 1334, 1335, 1336, 1337, 1338, 1339, 1340, 1341, 1342, 1343, 1344, 1345, 1346, 1347, 1348, 1349, 1350, 1351, 1352, 1353, 1354,
    1355, 1356, 1357, 1358, 1359, 1360, 1361, 1362, 1363, 1364, 1365, 1366, 1367, 1368, 1369, 1370, 1371, 1372, 1373, 1374, 1375, 1376, 1377, 1378,
    1379, 1380, 1381, 1382, 1383, 19, 20, 21, 22, 23, 24, 1384, 1385, 1386, 1387, 1388, 1389, 1390, 1391, 1392, 1393, 1394, 1395, 1396,
    1397, 1398, 25, 1399, 1400, 1401, 1402, 26, 1403, 1404, 1405, 1406, 27, 1407, 1408, 28, 1409, 1410, 1411, 1412, 29, 30, 1413, 1414,
    1415, 1416, 1417, 1418, 1419, 1420, 1421, 1422, 1423, 31, 32, 33, 34, 35, 36, 1424, 1425, 1426, 1427, 1428, 1429, 1430, 1431, 1432,
    1433, 1434, 1435, 1436, 1437, 1438, 1439, 1440, 1441, 1442, 1443, 1444, 1445, 1446, 1447, 1448, 1449, 1450, 1451, 1452, 1453, 1454, 1455, 1456,
    1457, 1458, 1459, 1460, 1461, 1462, 1463, 1464, 1465, 1466, 1467, 1468, 1469, 1470, 1471, 1472, 37, 1473, 1474, 1475, 1476, 1477, 1478, 1479,
    1480, 1481, 1482, 1483, 1484, 38, 39, 40, 1485, 1486, 1487, 41, 42, 1488, 1489, 1490, 1491, 1492, 1493, 1494, 1495, 1496, 1497, 1498,
    1499, 1500, 1501, 43, 1502, 1503, 1504, 1505, 1506, 1507, 1508, 1509, 44, 1510, 45, 1511, 1512, 1513, 1514, 1515, 1516, 1517, 1518, 1519,
    1520, 46, 1521, 1522, 1523, 1524, 47, 48, 1525, 1526, 1527, 1528, 1529, 1530, 1531, 1532, 1533, 49, 1534, 1535, 1536, 50, 1537, 1538,
    1539, 1540, 1541, 51, 1542, 1543, 1544, 1545, 52, 1546, 1547, 1548, 1549, 1550, 1551, 1552, 1553, 1554, 1555, 53, 1556, 1557, 54, 1558,
    1559, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 1560, 1561, 1562, 1563, 1564, 1565, 1566, 1567, 1568, 66, 67, 1569,
    68, 69, 1570, 1571, 1572, 1573, 1574, 1575, 1576, 1577, 1578, 1579, 1580, 1581, 1582, 70, 71, 1583, 72, 1584, 1585, 1586, 1587, 1588,
    1589, 1590, 1591, 1592, 1593, 1594, 1595, 1596, 73, 1597, 1598, 1599, 74, 1600, 1601, 1602, 1603, 1604, 1605, 1606, 1607, 1608, 1609, 1610,
    1611, 1612, 75, 1613, 1614, 76, 77, 78, 1615, 79, 1616, 1617, 80, 81, 1618, 1619, 1620, 1621, 1622, 1623, 1624, 1625, 1626, 1627,
    1628, 1629, 1630, 1631, 1632, 1633, 1634, 1635, 1636, 1637, 82, 1638, 1639, 1640, 1641, 83, 84, 1642, 1643, 1644, 1645, 1646, 1647, 1648,
    1649, 1, 2, 3, 4, 5, 85, 86, 1650, 87, 1651, 1652, 1653, 1654, 1655, 1656, 1657, 1658, 1659, 1660, 1661, 1662, 1663, 1664,
    1665, 1666, 1667, 1668, 1669, 1670, 1671, 1672, 1673, 1674, 1675, 1676, 1677, 1678, 1679, 1680, 1681, 1682, 1683, 1684, 1685, 1686, 1687, 88,
    89, 90, 1688, 91, 92, 93, 1689, 94, 95, 1690, 96, 1691, 1692, 97, 98, 99, 100, 101, 102, 103, 104, 1693, 1694, 105,
    1695, 106, 107, 108, 1696, 109, 1697, 1698, 110, 111, 112, 1699, 1700, 1701, 1702, 1703, 1704, 1705, 1706, 1707, 1708, 113, 114, 115,
    116, 1709, 1710, 1711, 117, 118, 1712, 1713, 1714, 1715, 1716, 1717, 1718, 1719, 1720, 119, 120, 121, 1721, 122, 123, 124, 125, 1722,
    126, 1723, 127, 128, 129, 130, 131, 1724, 132, 1725, 133, 134, 135, 136, 137, 138, 139, 1726, 1727, 140, 141, 142, 1728, 143,
    144, 1729, 1730, 145, 1731, 146, 1732, 147, 148, 1733, 149, 150, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162,
    163, 164, 1734, 1735, 1736, 1737, 165, 166, 1738, 1739, 167, 168, 1740, 169, 170, 171, 172, 173, 1741, 1742, 174, 175, 176, 177,
    1743, 1744, 178, 1745, 1746, 179, 1747, 1748, 180, 1749, 181, 182, 183, 184, 185, 1750, 186, 1751, 187, 188, 189, 190, 1752, 1753,
    191, 192, 193, 194, 195, 196, 197, 198, 199, 1754, 200, 201, 202, 203, 1755, 204, 205, 1756, 206, 207, 208, 209, 210, 211,
    1757, 212, 213, 214, 215, 1758, 6, 216, 217, 1759, 1760, 218, 219, 220, 221, 222, 223, 224, 225, 226, 227, 228, 229, 230,
    231, 232, 233, 1761, 234, 1762, 235, 236, 237, 238, 239, 1763, 240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250, 1764,
    251, 1765, 252, 253, 254, 1766, 255, 1767, 256, 257, 258, 259, 260, 261, 262, 263, 264, 265, 266, 267, 268, 1768, 269, 270,
    271, 272, 273, 1769, 274, 275, 1770, 276, 277, 278, 279, 280, 1771, 281, 282, 283, 284, 1772, 285, 286, 287, 288, 289, 290,
    291, 292, 1773, 1774, 293, 1775, 1776, 294, 295, 296, 1777, 297, 298, 299, 300, 301, 302, 303, 304, 305, 306, 1778, 307, 308,
    309, 310, 311, 1779, 1780, 312, 313, 314, 1781, 1782, 315, 316, 1783, 317, 318, 1784, 319, 1785, 1786, 1787, 1788, 320, 321, 322,
    323, 324, 325, 326, 327, 328, 329, 330, 331, 332, 333, 334, 335, 336, 337, 338, 339, 340, 341, 342, 343, 344, 345, 346,
    347, 348, 349, 1789, 350, 351, 352, 353, 1790, 354, 355, 356, 357, 358, 359, 360, 361, 362, 363, 364, 365, 1791, 366, 1792,
    367, 368, 1793, 369, 1794, 370, 371, 1795, 372, 373, 374, 375, 376, 1796, 377, 1797, 1798, 1799, 1800, 378, 379, 380, 7, 381,
    382, 383, 384, 385, 386, 387, 388, 389, 390, 391, 392, 393, 394, 395, 396, 397, 1801, 1802, 398, 1803, 1804, 399, 400, 401,
    402, 1805, 403, 404, 405, 406, 407, 408, 409, 410, 1806, 1807, 1808, 8, 411, 412, 1809, 1810, 1811, 1812, 1813, 1814, 413, 414,
    1815, 1816, 1817, 1818, 1819, 1820, 1821, 1822, 1823, 1824, 1825, 1826, 415, 416, 417, 1827, 1828, 1829, 418, 1830, 419, 420, 421, 422,
    423, 424, 1831, 1832, 425, 426, 427, 428, 429, 1833, 430, 431, 432, 433, 434, 435, 436, 1834, 437, 438, 439, 440, 441, 1835,
    442, 443, 444, 445, 446, 447, 448, 449, 1836, 450, 451, 1837, 452, 453, 454, 455, 456, 457, 458, 459, 460, 461, 462, 463,
    1838, 1839, 464, 465, 466, 467, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477, 478, 1840, 1841, 1842, 1843, 479, 480, 481,
    1844, 482, 483, 484, 485, 486, 487, 488, 489, 1845, 1846, 1847, 1848, 490, 491, 492, 493, 494, 495, 496, 497, 498, 499, 1849,
    500, 501, 1850, 1851, 1852, 502, 503, 504, 505, 506, 507, 508, 509, 510, 511, 512, 513, 514, 515, 516, 517, 518, 519, 520,
    521, 522, 523, 524, 525, 526, 527, 528, 529, 1853, 1854, 1855, 1856, 1857, 530, 531, 532, 1858, 1859, 533, 534, 535, 536, 537,
    1860, 538, 1861, 539, 540, 541, 542, 543, 1862, 544, 545, 546, 1863, 547, 1864, 548, 549, 550, 551, 552, 1865, 553, 554, 1866,
    1867, 1868, 1869, 1870, 1871, 1872, 1873, 1874, 1875, 555, 1876, 556, 1877, 1878, 1879, 557, 558, 1880, 1881, 1882, 1883, 1884, 1885, 559,
    560, 561, 562, 563, 1886, 564, 1887, 1888, 1889, 565, 566, 567, 568, 569, 570, 571, 572, 1890, 1891, 573, 574, 575, 576, 577,
    1892, 1893, 578, 579, 580, 1894, 1895, 581, 582, 583, 584, 585, 1896, 586, 587, 588, 589, 590, 591, 592, 593, 1897, 594, 595,
    1898, 596, 597, 1899, 598, 1900, 599, 600, 601, 602, 603, 604, 605, 606, 607, 608, 609, 610, 611, 612, 613, 614, 1901, 1902,
    1903, 1904, 615, 616, 1905, 617, 618, 1906, 1907, 1908, 619, 1909, 1910, 620, 621, 622, 1911, 623, 624, 625, 626, 627, 628, 1912,
    629, 630, 631, 1913, 632, 633, 634, 635, 1914, 636, 637, 638, 639, 640, 1915, 1916, 641, 642, 643, 644, 1917, 645, 646, 647,
    648, 649, 650, 651, 652, 653, 654, 655, 656, 657, 658, 659, 660, 661, 662, 663, 664, 665, 666, 667, 668, 669, 670, 671,
    672, 1918, 673, 9, 674, 675, 676, 1919, 677, 678, 679, 680, 681, 682, 683, 684, 685, 686, 687, 688, 689, 690, 691, 1920,
    692, 693, 694, 695, 696, 697, 698, 699, 700, 701, 702, 703, 704, 1921, 1922, 705, 706, 707, 708, 709, 710, 711, 1923, 712,
    713, 714, 715, 716, 717, 718, 1924, 1925, 719, 1926, 720, 721, 722, 1927, 723, 1928, 724, 725, 726, 727, 728, 729, 730, 1929,
    1930, 1931, 731, 732, 733, 734, 735, 736, 737, 1932, 738, 1933, 739, 740, 741, 742, 743, 744, 1934, 1935, 745, 1936, 1937, 1938,
    746, 747, 748, 749, 750, 751, 752, 753, 754, 755, 756, 757, 1939, 1940, 758, 759, 760, 761, 762, 763, 764, 765, 766, 767,
    768, 769, 1941, 1942, 1943, 770, 771, 772, 773, 774, 775, 776, 777, 1944, 1945, 1946, 1947, 1948, 1949, 1950, 778, 779, 780, 1951,
    781, 782, 783, 784, 785, 786, 787, 788, 789, 790, 791, 792, 793, 1952, 794, 795, 796, 797, 798, 799, 800, 801, 802, 803,
    804, 805, 806, 807, 808, 809, 1953, 810, 811, 1954, 1955, 1956, 1957, 812, 813, 814, 815, 1958, 1959, 816, 817, 1960, 818, 1961,
    1962, 819, 820, 821, 822, 823, 824, 825, 826, 827, 828, 829, 830, 831, 832, 833, 834, 835, 836, 1963, 837, 838, 839, 840,
    841, 842, 843, 844, 845, 846, 847, 848, 849, 850, 851, 1964, 852, 853, 854, 855, 856, 1965, 1966, 857, 858, 859, 1967, 1968,
    860, 861, 862, 863, 864, 865, 866, 867, 868, 869, 870, 871, 872, 873, 874, 875, 876, 877, 878, 879, 880, 1969, 881, 882,
    883, 884, 1970, 885, 886, 887, 1971, 888, 1972, 889, 1973, 1974, 890, 891, 892, 893, 894, 895, 896, 1975, 897, 1976, 1977, 898,
    899, 900, 901, 902, 903, 904, 905, 906, 907, 1978, 908, 909, 1979, 910, 911, 912, 913, 914, 915, 916, 917, 1980, 1981, 1982,
    1983, 1984, 1985, 1986, 1987, 1988, 1989, 1990, 1991, 1992, 1993, 1994, 1995, 1996, 1997, 1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005, 2006,
    2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030,
    2031, 2032, 2033, 2034, 2035, 2036, 2037, 2038, 2039, 2040, 2041, 2042, 2043, 2044, 2045, 2046, 2047, 2048, 2049, 2050, 2051, 2052, 2053, 2054,
    2055, 2056, 2057, 2058, 2059, 2060, 2061, 2062, 2063, 2064, 2065, 2066, 2067, 2068, 918, 2069, 2070, 2071, 919, 2072, 2073, 2074, 2075, 2076,
    2077, 2078, 920, 2079, 921, 922, 923, 2080, 2081, 924, 925, 926, 927, 928, 929, 2082, 930, 931, 932, 10, 933, 934, 11, 935,
    936, 937, 2083, 938, 939, 2084, 2085, 940, 941, 942, 943, 2086, 944, 2087, 945, 946, 2088, 2089, 947, 948, 949, 950, 951, 952,
    953, 2090, 2091, 954, 955, 956, 957, 958, 959, 960, 961, 962, 963, 964, 965, 966, 2092, 2093, 967, 2094, 968, 969, 2095, 970,
    971, 972, 2096, 973, 974, 975, 976, 977, 978, 979, 12, 980, 981, 2097, 982, 983, 984, 985, 986, 987, 988, 989, 2098, 990,
    991, 2099, 992, 993, 994, 995, 2100, 996, 997, 998, 999, 1000, 1001, 1002, 2101, 1003, 1004, 1005, 1006, 2102, 2103, 2104, 2105, 2106,
    1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014, 2107, 2108, 1015, 1016, 1017, 2109, 1018, 2110, 2111, 1019, 1020, 1021, 1022, 1023, 2112, 1024,
    1025, 2113, 2114, 2115, 2116,
];
/// How many of the first are the names every object of the language answers to.
pub const INBORN: u32 = 12;
/// The keys that are names.
#[allow(non_upper_case_globals)]
pub mod k {
    use super::super::K;
    pub const B: K = K(37);
    pub const COST_BASIS: K = K(38);
    pub const COST_MIN: K = K(39);
    pub const COST_RULE: K = K(40);
    pub const COUNTS: K = K(41);
    pub const COUNT_ON: K = K(42);
    pub const D: K = K(43);
    pub const Fq: K = K(44);
    pub const G: K = K(45);
    pub const INTRODUCTIONS: K = K(46);
    pub const LADDER: K = K(47);
    pub const LADDER_BY: K = K(48);
    pub const MARKET: K = K(49);
    pub const NOTES: K = K(51);
    pub const OPEN: K = K(52);
    pub const P: K = K(53);
    pub const PEOPLE: K = K(54);
    pub const PLACED: K = K(55);
    pub const PRICE: K = K(56);
    pub const PRICE_ENGINE: K = K(57);
    pub const PRICE_LOCK: K = K(58);
    pub const PRICE_LOCK_ON: K = K(59);
    pub const PRICE_SET: K = K(60);
    pub const PRODUCTS: K = K(61);
    pub const PROD_OPENING: K = K(62);
    pub const PROD_ORDER: K = K(63);
    pub const PROFILE_RULE: K = K(64);
    pub const PROFIT_RULE: K = K(65);
    pub const QUEUE_COMMITTED: K = K(66);
    pub const QUOTES: K = K(67);
    pub const R: K = K(68);
    pub const R0_NETWORK: K = K(69);
    pub const REWARD: K = K(70);
    pub const REWARD_OPEN: K = K(71);
    pub const RULES: K = K(72);
    pub const SHRINK_ATTRIB: K = K(73);
    pub const STATED_STOCK: K = K(74);
    pub const T: K = K(75);
    pub const T1: K = K(76);
    pub const T2: K = K(77);
    pub const T3: K = K(78);
    pub const TERMS: K = K(79);
    pub const TIER_OF: K = K(80);
    pub const TIER_RULE: K = K(81);
    pub const U: K = K(82);
    pub const V: K = K(83);
    pub const W: K = K(84);
    pub const _draft: K = K(85);
    pub const _lots: K = K(86);
    pub const a: K = K(87);
    pub const aRetail: K = K(88);
    pub const aWhole: K = K(89);
    pub const abnormalNote: K = K(90);
    pub const absorbed: K = K(91);
    pub const account: K = K(92);
    pub const ack: K = K(93);
    pub const acts: K = K(94);
    pub const add: K = K(95);
    pub const added: K = K(96);
    pub const adds: K = K(97);
    pub const admin: K = K(98);
    pub const advTotal: K = K(99);
    pub const advanceUnits: K = K(100);
    pub const afterLeak: K = K(101);
    pub const again: K = K(102);
    pub const against: K = K(103);
    pub const agreed: K = K(104);
    pub const align: K = K(105);
    pub const all: K = K(106);
    pub const alloc: K = K(107);
    pub const already: K = K(108);
    pub const amend: K = K(109);
    pub const amendKind: K = K(110);
    pub const amends: K = K(111);
    pub const amount: K = K(112);
    pub const anchorG: K = K(113);
    pub const anchorQ: K = K(114);
    pub const anchorX: K = K(115);
    pub const anchors: K = K(116);
    pub const answer: K = K(117);
    pub const append: K = K(118);
    pub const appended: K = K(119);
    pub const applied: K = K(120);
    pub const appoint: K = K(121);
    pub const approved: K = K(122);
    pub const ar: K = K(123);
    pub const arGross: K = K(124);
    pub const arList: K = K(125);
    pub const r#as: K = K(126);
    pub const ask: K = K(127);
    pub const asked: K = K(128);
    pub const assoc: K = K(129);
    pub const associate: K = K(130);
    pub const associates: K = K(131);
    pub const at: K = K(132);
    pub const attrib: K = K(133);
    pub const auto: K = K(134);
    pub const available: K = K(135);
    pub const averageCost: K = K(136);
    pub const avgDel: K = K(137);
    pub const b: K = K(138);
    pub const back: K = K(139);
    pub const bad: K = K(140);
    pub const balance: K = K(141);
    pub const band: K = K(142);
    pub const bands: K = K(143);
    pub const banned: K = K(144);
    pub const base: K = K(145);
    pub const basis: K = K(146);
    pub const bdr: K = K(147);
    pub const before: K = K(148);
    pub const below: K = K(149);
    pub const best: K = K(150);
    pub const beyond: K = K(151);
    pub const big: K = K(152);
    pub const bigFrom: K = K(153);
    pub const bigShare: K = K(154);
    pub const bigger: K = K(155);
    pub const biggerShare: K = K(156);
    pub const bkt: K = K(157);
    pub const blend: K = K(158);
    pub const boardBy: K = K(159);
    pub const boardSizes: K = K(160);
    pub const body: K = K(161);
    pub const book: K = K(162);
    pub const booked: K = K(163);
    pub const booked_seq: K = K(164);
    pub const bound: K = K(165);
    pub const bt: K = K(166);
    pub const bulkExp: K = K(167);
    pub const buy: K = K(168);
    pub const buyRM: K = K(169);
    pub const buyUnits: K = K(170);
    pub const buyer: K = K(171);
    pub const buyers: K = K(172);
    pub const by: K = K(173);
    pub const byKey: K = K(174);
    pub const byProduct: K = K(175);
    pub const byRid: K = K(176);
    pub const c: K = K(177);
    pub const cancelled: K = K(178);
    pub const cancelledOn: K = K(179);
    pub const candy: K = K(180);
    pub const cap: K = K(181);
    pub const capped: K = K(182);
    pub const card: K = K(183);
    pub const cardNote: K = K(184);
    pub const cards: K = K(185);
    pub const cash: K = K(186);
    pub const cashRaw: K = K(187);
    pub const ceiling: K = K(188);
    pub const ceilingX: K = K(189);
    pub const centre: K = K(190);
    pub const changed: K = K(191);
    pub const charAt: K = K(192);
    pub const charCodeAt: K = K(193);
    pub const claim: K = K(194);
    pub const claimId: K = K(195);
    pub const claimOf: K = K(196);
    pub const claimed: K = K(197);
    pub const clamp: K = K(198);
    pub const cleared: K = K(199);
    pub const close: K = K(200);
    pub const closed: K = K(201);
    pub const cls: K = K(202);
    pub const code: K = K(203);
    pub const cogs: K = K(204);
    pub const col: K = K(205);
    pub const collected: K = K(206);
    pub const collection: K = K(207);
    pub const cols: K = K(208);
    pub const commitUnits: K = K(209);
    pub const committed_at: K = K(210);
    pub const common: K = K(211);
    pub const completed_at: K = K(212);
    pub const concat: K = K(213);
    pub const conf: K = K(214);
    pub const conflicts: K = K(215);
    pub const contact: K = K(216);
    pub const contacts: K = K(217);
    pub const cost: K = K(218);
    pub const costBasis: K = K(219);
    pub const costPerKg: K = K(220);
    pub const costRule: K = K(221);
    pub const count: K = K(222);
    pub const counted: K = K(223);
    pub const counter: K = K(224);
    pub const counts: K = K(225);
    pub const cover: K = K(226);
    pub const coverDate: K = K(227);
    pub const coverDays: K = K(228);
    pub const coverFree: K = K(229);
    pub const coverGuard: K = K(230);
    pub const coverRM: K = K(231);
    pub const coverUnits: K = K(232);
    pub const coverable: K = K(233);
    pub const credit: K = K(234);
    pub const creditCeilingRM: K = K(235);
    pub const creditDays: K = K(236);
    pub const creditUnits: K = K(237);
    pub const cross: K = K(238);
    pub const crossings: K = K(239);
    pub const cur: K = K(240);
    pub const currentStock: K = K(241);
    pub const customer: K = K(242);
    pub const customerRefunds: K = K(243);
    pub const cycles: K = K(244);
    pub const d: K = K(245);
    pub const d14: K = K(246);
    pub const d28: K = K(247);
    pub const d7: K = K(248);
    pub const dOn: K = K(249);
    pub const dSrc: K = K(250);
    pub const date: K = K(251);
    pub const dated: K = K(252);
    pub const day: K = K(253);
    pub const days: K = K(254);
    pub const declined: K = K(255);
    pub const defRows: K = K(256);
    pub const defUnits: K = K(257);
    pub const defaultPO: K = K(258);
    pub const defaultProd: K = K(259);
    pub const defaultRM: K = K(260);
    pub const defaulted: K = K(261);
    pub const defaultedOn: K = K(262);
    pub const defaults: K = K(263);
    pub const delN: K = K(264);
    pub const delPerOrder: K = K(265);
    pub const delete: K = K(266);
    pub const deliv: K = K(267);
    pub const delivRaw: K = K(268);
    pub const delivered: K = K(269);
    pub const deliveredOn: K = K(270);
    pub const deliveredQty: K = K(271);
    pub const deliveredShare: K = K(272);
    pub const delivery: K = K(273);
    pub const deliveryRM: K = K(274);
    pub const demand: K = K(275);
    pub const departed: K = K(276);
    pub const derived: K = K(277);
    pub const desired: K = K(278);
    pub const desk: K = K(279);
    pub const dflt: K = K(280);
    pub const dir: K = K(281);
    pub const direction: K = K(282);
    pub const dn: K = K(283);
    pub const does: K = K(284);
    pub const dots: K = K(285);
    pub const dow: K = K(286);
    pub const down: K = K(287);
    pub const downstream: K = K(288);
    pub const draft: K = K(289);
    pub const drafted: K = K(290);
    pub const drift: K = K(291);
    pub const driftBooks: K = K(292);
    pub const due: K = K(293);
    pub const dues: K = K(294);
    pub const dv: K = K(295);
    pub const dynamic: K = K(296);
    pub const earlier: K = K(297);
    pub const early: K = K(298);
    pub const earned: K = K(299);
    pub const edit: K = K(300);
    pub const eff: K = K(301);
    pub const effEx: K = K(302);
    pub const elevate: K = K(303);
    pub const empty: K = K(304);
    pub const ends: K = K(305);
    pub const endsWith: K = K(306);
    pub const entries: K = K(307);
    pub const entry: K = K(308);
    pub const entryMoves: K = K(309);
    pub const error: K = K(310);
    pub const every: K = K(311);
    pub const exact: K = K(312);
    pub const expect: K = K(313);
    pub const expectedOn: K = K(314);
    pub const f: K = K(315);
    pub const fallbackMargin: K = K(316);
    pub const fast: K = K(317);
    pub const fault: K = K(318);
    pub const fields: K = K(319);
    pub const fill: K = K(320);
    pub const filter: K = K(321);
    pub const find: K = K(322);
    pub const findIndex: K = K(323);
    pub const fingerprint: K = K(324);
    pub const first: K = K(325);
    pub const fits: K = K(326);
    pub const fixed: K = K(327);
    pub const flatMap: K = K(328);
    pub const floor: K = K(329);
    pub const floorCost: K = K(330);
    pub const floorEx: K = K(331);
    pub const floorTo: K = K(332);
    pub const floorX: K = K(333);
    pub const floors: K = K(334);
    pub const flour: K = K(335);
    pub const fold: K = K(336);
    pub const folded: K = K(337);
    pub const forEach: K = K(338);
    pub const forFriend: K = K(339);
    pub const forecast: K = K(340);
    pub const form: K = K(341);
    pub const free: K = K(342);
    pub const freight: K = K(343);
    pub const freightPerTrip: K = K(344);
    pub const freightRate: K = K(345);
    pub const frequent: K = K(346);
    pub const frequentPerMonth: K = K(347);
    pub const friend: K = K(348);
    pub const from: K = K(349);
    pub const fromLadder: K = K(350);
    pub const full: K = K(351);
    pub const fullPaid: K = K(352);
    pub const fullProvDays: K = K(353);
    pub const gHi: K = K(354);
    pub const gLo: K = K(355);
    pub const gap: K = K(356);
    pub const gaps: K = K(357);
    pub const gas: K = K(358);
    pub const gated: K = K(359);
    pub const gatedFriend: K = K(360);
    pub const geo: K = K(361);
    pub const get: K = K(362);
    pub const getTime: K = K(363);
    pub const getUTCDate: K = K(364);
    pub const getUTCDay: K = K(365);
    pub const gifts: K = K(366);
    pub const given: K = K(367);
    pub const good: K = K(368);
    pub const goods: K = K(369);
    pub const goodwill: K = K(370);
    pub const goodwillRM: K = K(371);
    pub const grid: K = K(372);
    pub const gridFallback: K = K(373);
    pub const grossMargin: K = K(374);
    pub const habit: K = K(375);
    pub const habits: K = K(376);
    pub const hand: K = K(377);
    pub const handlingRM: K = K(378);
    pub const handover: K = K(379);
    pub const has: K = K(380);
    pub const held: K = K(381);
    pub const hi: K = K(382);
    pub const hide: K = K(383);
    pub const hideDays: K = K(384);
    pub const high: K = K(385);
    pub const history: K = K(386);
    pub const hol: K = K(387);
    pub const holVerifiedTo: K = K(388);
    pub const hold: K = K(389);
    pub const holdDays: K = K(390);
    pub const holidays: K = K(391);
    pub const hols: K = K(392);
    pub const how: K = K(393);
    pub const hurdle: K = K(394);
    pub const i: K = K(395);
    pub const ias2: K = K(396);
    pub const id: K = K(397);
    pub const imported: K = K(398);
    pub const inTransit: K = K(399);
    pub const incentive: K = K(400);
    pub const includes: K = K(401);
    pub const indexOf: K = K(402);
    pub const inn: K = K(403);
    pub const input: K = K(404);
    pub const inputs: K = K(405);
    pub const intro: K = K(406);
    pub const introduced: K = K(407);
    pub const introducer: K = K(408);
    pub const introductions: K = K(409);
    pub const inventoriable: K = K(410);
    pub const isSalt: K = K(411);
    pub const iso: K = K(412);
    pub const item: K = K(413);
    pub const items: K = K(414);
    pub const jln: K = K(415);
    pub const join: K = K(416);
    pub const k: K = K(417);
    pub const key: K = K(418);
    pub const keys: K = K(419);
    pub const kg: K = K(420);
    pub const kind: K = K(421);
    pub const kl: K = K(422);
    pub const known: K = K(423);
    pub const kpg: K = K(424);
    pub const ladder: K = K(425);
    pub const landed: K = K(426);
    pub const lapse: K = K(427);
    pub const lapseDays: K = K(428);
    pub const lapsed: K = K(429);
    pub const last: K = K(430);
    pub const lastRate: K = K(431);
    pub const late: K = K(432);
    pub const lateLong: K = K(433);
    pub const lateResetRepeat: K = K(434);
    pub const lateWindowDays: K = K(435);
    pub const latest: K = K(436);
    pub const lawStepped: K = K(437);
    pub const lead: K = K(438);
    pub const leadDays: K = K(439);
    pub const leadOf: K = K(440);
    pub const leak: K = K(441);
    pub const leakInfoFrom: K = K(442);
    pub const leakPct: K = K(443);
    pub const least: K = K(444);
    pub const ledgerKey: K = K(445);
    pub const ledgerStock: K = K(446);
    pub const left: K = K(447);
    pub const length: K = K(448);
    pub const lent: K = K(449);
    pub const less30: K = K(450);
    pub const level: K = K(451);
    pub const lift: K = K(452);
    pub const liftSince: K = K(453);
    pub const lifted: K = K(454);
    pub const light: K = K(455);
    pub const limit: K = K(456);
    pub const linkTo: K = K(457);
    pub const list: K = K(458);
    pub const listQty: K = K(459);
    pub const listRM: K = K(460);
    pub const live: K = K(461);
    pub const lo: K = K(462);
    pub const loan: K = K(463);
    pub const loanDay: K = K(464);
    pub const loanUnits: K = K(465);
    pub const loans: K = K(466);
    pub const localityFallback: K = K(467);
    pub const lock: K = K(468);
    pub const lockAge: K = K(469);
    pub const lockBase: K = K(470);
    pub const lockDays: K = K(471);
    pub const lockOn: K = K(472);
    pub const lockState: K = K(473);
    pub const locked: K = K(474);
    pub const lockedOn: K = K(475);
    pub const log: K = K(476);
    pub const long: K = K(477);
    pub const longLate: K = K(478);
    pub const lot: K = K(479);
    pub const lotDate: K = K(480);
    pub const lotFloor: K = K(481);
    pub const lotQty: K = K(482);
    pub const lots: K = K(483);
    pub const low: K = K(484);
    pub const lower: K = K(485);
    pub const loyal: K = K(486);
    pub const loyalDays: K = K(487);
    pub const loyalOrders: K = K(488);
    pub const loyalWithinDays: K = K(489);
    pub const makerRequest: K = K(490);
    pub const map: K = K(491);
    pub const margin: K = K(492);
    pub const margin30: K = K(493);
    pub const marginDay: K = K(494);
    pub const marginPct: K = K(495);
    pub const marginRM: K = K(496);
    pub const marginShift: K = K(497);
    pub const marginX: K = K(498);
    pub const mark: K = K(499);
    pub const marked: K = K(500);
    pub const market: K = K(501);
    pub const marks: K = K(502);
    pub const markup: K = K(503);
    pub const markupCurve: K = K(504);
    pub const markupX: K = K(505);
    pub const max: K = K(506);
    pub const maxRm: K = K(507);
    pub const maxSize: K = K(508);
    pub const mean: K = K(509);
    pub const meanLot: K = K(510);
    pub const measured: K = K(511);
    pub const med: K = K(512);
    pub const medQty: K = K(513);
    pub const medRM: K = K(514);
    pub const medWas: K = K(515);
    pub const median: K = K(516);
    pub const memo: K = K(517);
    pub const method: K = K(518);
    pub const mg: K = K(519);
    pub const mid: K = K(520);
    pub const min: K = K(521);
    pub const minPerUnit: K = K(522);
    pub const minPoints: K = K(523);
    pub const minRm: K = K(524);
    pub const minSettled: K = K(525);
    pub const mine: K = K(526);
    pub const mix: K = K(527);
    pub const r#mod: K = K(528);
    pub const mode: K = K(529);
    pub const moneyRate: K = K(530);
    pub const more: K = K(531);
    pub const r#move: K = K(532);
    pub const moved: K = K(533);
    pub const movedAt: K = K(534);
    pub const movedOn: K = K(535);
    pub const movedUnits: K = K(536);
    pub const moves: K = K(537);
    pub const msgs: K = K(538);
    pub const multiples: K = K(539);
    pub const mv: K = K(540);
    pub const n: K = K(541);
    pub const name: K = K(542);
    pub const named: K = K(543);
    pub const names: K = K(544);
    pub const need: K = K(545);
    pub const net: K = K(546);
    pub const never: K = K(547);
    pub const newBuyers: K = K(548);
    pub const newId: K = K(549);
    pub const newQty: K = K(550);
    pub const newTotal: K = K(551);
    pub const newest: K = K(552);
    pub const next: K = K(553);
    pub const nextRid: K = K(554);
    pub const none: K = K(555);
    pub const normalize: K = K(556);
    pub const note: K = K(557);
    pub const notes: K = K(558);
    pub const nrs: K = K(559);
    pub const nrsAt: K = K(560);
    pub const nrsBy: K = K(561);
    pub const nrsFixed: K = K(562);
    pub const nrsFloor: K = K(563);
    pub const num: K = K(564);
    pub const of: K = K(565);
    pub const off: K = K(566);
    pub const offRM: K = K(567);
    pub const offUnits: K = K(568);
    pub const oil: K = K(569);
    pub const ok: K = K(570);
    pub const old: K = K(571);
    pub const on: K = K(572);
    pub const onOpening: K = K(573);
    pub const onRows: K = K(574);
    pub const onTime: K = K(575);
    pub const onWay: K = K(576);
    pub const one: K = K(577);
    pub const oneOff: K = K(578);
    pub const oneOffWas: K = K(579);
    pub const only: K = K(580);
    pub const open: K = K(581);
    pub const opening: K = K(582);
    pub const openingRate: K = K(583);
    pub const operation: K = K(584);
    pub const order: K = K(585);
    pub const orderCode: K = K(586);
    pub const orderId: K = K(587);
    pub const orderKey: K = K(588);
    pub const orderShare: K = K(589);
    pub const ordered: K = K(590);
    pub const orders: K = K(591);
    pub const ordersDay: K = K(592);
    pub const out: K = K(593);
    pub const outside: K = K(594);
    pub const over: K = K(595);
    pub const overdueDays: K = K(596);
    pub const overstock: K = K(597);
    pub const oweRM: K = K(598);
    pub const oweUnits: K = K(599);
    pub const owed: K = K(600);
    pub const owedUnits: K = K(601);
    pub const owedWith: K = K(602);
    pub const owes: K = K(603);
    pub const p: K = K(604);
    pub const p25: K = K(605);
    pub const p75: K = K(606);
    pub const p90: K = K(607);
    pub const pOn: K = K(608);
    pub const pSrc: K = K(609);
    pub const pace: K = K(610);
    pub const paceActs: K = K(611);
    pub const pacePts: K = K(612);
    pub const padStart: K = K(613);
    pub const paid: K = K(614);
    pub const paidOn: K = K(615);
    pub const paidOver: K = K(616);
    pub const pairs: K = K(617);
    pub const parent: K = K(618);
    pub const partner: K = K(619);
    pub const partners: K = K(620);
    pub const parts: K = K(621);
    pub const party: K = K(622);
    pub const passed: K = K(623);
    pub const pastTable: K = K(624);
    pub const path: K = K(625);
    pub const paused: K = K(626);
    pub const pay: K = K(627);
    pub const payWin: K = K(628);
    pub const payload: K = K(629);
    pub const payments: K = K(630);
    pub const pct: K = K(631);
    pub const pend: K = K(632);
    pub const pendRows: K = K(633);
    pub const pending: K = K(634);
    pub const pendingUnits: K = K(635);
    pub const per: K = K(636);
    pub const perDay: K = K(637);
    pub const perMonth: K = K(638);
    pub const perOrder: K = K(639);
    pub const perUnit: K = K(640);
    pub const pin: K = K(641);
    pub const pinnedInMaster: K = K(642);
    pub const pj: K = K(643);
    pub const place: K = K(644);
    pub const placeholder: K = K(645);
    pub const places: K = K(646);
    pub const plain: K = K(647);
    pub const plan: K = K(648);
    pub const point: K = K(649);
    pub const points: K = K(650);
    pub const policy: K = K(651);
    pub const pop: K = K(652);
    pub const pr: K = K(653);
    pub const preOpening: K = K(654);
    pub const prepay: K = K(655);
    pub const presets: K = K(656);
    pub const price: K = K(657);
    pub const priceEx: K = K(658);
    pub const priceSet: K = K(659);
    pub const priced: K = K(660);
    pub const pricedSales: K = K(661);
    pub const prices: K = K(662);
    pub const priceset: K = K(663);
    pub const pricing: K = K(664);
    pub const prior: K = K(665);
    pub const problems: K = K(666);
    pub const prod: K = K(667);
    pub const prodOrder: K = K(668);
    pub const product: K = K(669);
    pub const progress: K = K(670);
    pub const promRM: K = K(671);
    pub const promUnits: K = K(672);
    pub const proof: K = K(673);
    pub const pts: K = K(674);
    pub const purchases: K = K(675);
    pub const push: K = K(676);
    pub const q: K = K(677);
    pub const qty: K = K(678);
    pub const quality: K = K(679);
    pub const queueIt: K = K(680);
    pub const queued: K = K(681);
    pub const quiet: K = K(682);
    pub const quote: K = K(683);
    pub const quoteRate: K = K(684);
    pub const quotes: K = K(685);
    pub const r: K = K(686);
    pub const r2: K = K(687);
    pub const r3: K = K(688);
    pub const r3For: K = K(689);
    pub const r3Hurdle: K = K(690);
    pub const rare: K = K(691);
    pub const rareAfterDays: K = K(692);
    pub const rarePerMonth: K = K(693);
    pub const rate: K = K(694);
    pub const rate14: K = K(695);
    pub const rate28: K = K(696);
    pub const rateAsk: K = K(697);
    pub const rateHigh: K = K(698);
    pub const rateLow: K = K(699);
    pub const rateNow: K = K(700);
    pub const rates: K = K(701);
    pub const ratio: K = K(702);
    pub const raw: K = K(703);
    pub const rawDays: K = K(704);
    pub const reachDate: K = K(705);
    pub const reachDays: K = K(706);
    pub const reaches: K = K(707);
    pub const ready: K = K(708);
    pub const rebate: K = K(709);
    pub const rebateKg: K = K(710);
    pub const rec: K = K(711);
    pub const receivedOn: K = K(712);
    pub const receivedPO: K = K(713);
    pub const receivedQty: K = K(714);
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
    pub const r#ref: K = K(726);
    pub const refKg: K = K(727);
    pub const referral: K = K(728);
    pub const refs: K = K(729);
    pub const refund: K = K(730);
    pub const refunds: K = K(731);
    pub const refused: K = K(732);
    pub const register: K = K(733);
    pub const registrationDependencies: K = K(734);
    pub const regular: K = K(735);
    pub const rej: K = K(736);
    pub const rejMove: K = K(737);
    pub const rel: K = K(738);
    pub const rename: K = K(739);
    pub const renames: K = K(740);
    pub const reorder: K = K(741);
    pub const reorderAt: K = K(742);
    pub const reorderUnits: K = K(743);
    pub const repaid: K = K(744);
    pub const repay: K = K(745);
    pub const repl: K = K(746);
    pub const replCost: K = K(747);
    pub const replace: K = K(748);
    pub const replay: K = K(749);
    pub const report: K = K(750);
    pub const request: K = K(751);
    pub const request_fingerprint: K = K(752);
    pub const resell: K = K(753);
    pub const reseller: K = K(754);
    pub const resource: K = K(755);
    pub const response: K = K(756);
    pub const restate: K = K(757);
    pub const retail: K = K(758);
    pub const retailExp: K = K(759);
    pub const retailTo: K = K(760);
    pub const rev: K = K(761);
    pub const revCollected: K = K(762);
    pub const revTotal: K = K(763);
    pub const reverse: K = K(764);
    pub const review: K = K(765);
    pub const reviewDays: K = K(766);
    pub const reviewMeasured: K = K(767);
    pub const revision: K = K(768);
    pub const reward: K = K(769);
    pub const rewardOf: K = K(770);
    pub const rhythm: K = K(771);
    pub const rice: K = K(772);
    pub const ricejelly: K = K(773);
    pub const rid: K = K(774);
    pub const rids: K = K(775);
    pub const risk: K = K(776);
    pub const rm: K = K(777);
    pub const rmPerKm: K = K(778);
    pub const road: K = K(779);
    pub const roadFactor: K = K(780);
    pub const rolls: K = K(781);
    pub const room: K = K(782);
    pub const roster: K = K(783);
    pub const round: K = K(784);
    pub const roundTo: K = K(785);
    pub const row: K = K(786);
    pub const rowKey: K = K(787);
    pub const rowNote: K = K(788);
    pub const rows: K = K(789);
    pub const rule: K = K(790);
    pub const rulePct: K = K(791);
    pub const rulePlaceholder: K = K(792);
    pub const rules: K = K(793);
    pub const run: K = K(794);
    pub const rung: K = K(795);
    pub const rungs: K = K(796);
    pub const rwdLoyal: K = K(797);
    pub const rwdRate: K = K(798);
    pub const rwdStep: K = K(799);
    pub const s: K = K(800);
    pub const s053: K = K(801);
    pub const s208: K = K(802);
    pub const s234: K = K(803);
    pub const safety: K = K(804);
    pub const said: K = K(805);
    pub const sale: K = K(806);
    pub const sales: K = K(807);
    pub const salt: K = K(808);
    pub const sameDay: K = K(809);
    pub const sampleLoad: K = K(810);
    pub const sampleShare: K = K(811);
    pub const scale: K = K(812);
    pub const scaled: K = K(813);
    pub const score: K = K(814);
    pub const second: K = K(815);
    pub const selfUse: K = K(816);
    pub const selfUseLog: K = K(817);
    pub const set: K = K(818);
    pub const setOff: K = K(819);
    pub const setUTCDate: K = K(820);
    pub const settle: K = K(821);
    pub const settled: K = K(822);
    pub const settledKg: K = K(823);
    pub const settledOn: K = K(824);
    pub const settledRM: K = K(825);
    pub const settles: K = K(826);
    pub const sg: K = K(827);
    pub const sgi: K = K(828);
    pub const share: K = K(829);
    pub const shares: K = K(830);
    pub const sheet: K = K(831);
    pub const shift: K = K(832);
    pub const short: K = K(833);
    pub const shortBy: K = K(834);
    pub const shortUnits: K = K(835);
    pub const shortfall: K = K(836);
    pub const shown: K = K(837);
    pub const shrink: K = K(838);
    pub const shrinkRate: K = K(839);
    pub const shrinkRaw: K = K(840);
    pub const shut: K = K(841);
    pub const side: K = K(842);
    pub const sig: K = K(843);
    pub const sigma: K = K(844);
    pub const sim: K = K(845);
    pub const since: K = K(846);
    pub const sinceLastDays: K = K(847);
    pub const sinceLot: K = K(848);
    pub const site: K = K(849);
    pub const siteOnly: K = K(850);
    pub const size: K = K(851);
    pub const sizes: K = K(852);
    pub const sizesBy: K = K(853);
    pub const slice: K = K(854);
    pub const slow: K = K(855);
    pub const small: K = K(856);
    pub const smallShare: K = K(857);
    pub const smallUpTo: K = K(858);
    pub const smaller: K = K(859);
    pub const sold: K = K(860);
    pub const soldUnits: K = K(861);
    pub const some: K = K(862);
    pub const sort: K = K(863);
    pub const sortBook: K = K(864);
    pub const spanFloorDays: K = K(865);
    pub const specialOrders: K = K(866);
    pub const specialRev: K = K(867);
    pub const spent: K = K(868);
    pub const splice: K = K(869);
    pub const split: K = K(870);
    pub const src: K = K(871);
    pub const sri: K = K(872);
    pub const st: K = K(873);
    pub const st2: K = K(874);
    pub const staged: K = K(875);
    pub const stale: K = K(876);
    pub const staleDays: K = K(877);
    pub const stand: K = K(878);
    pub const standDown: K = K(879);
    pub const start: K = K(880);
    pub const startFrom: K = K(881);
    pub const startsWith: K = K(882);
    pub const state: K = K(883);
    pub const stated: K = K(884);
    pub const statedStock: K = K(885);
    pub const statedStockBy: K = K(886);
    pub const status: K = K(887);
    pub const step: K = K(888);
    pub const stock: K = K(889);
    pub const stockBasis: K = K(890);
    pub const stockCost: K = K(891);
    pub const stockCounted: K = K(892);
    pub const stockNote: K = K(893);
    pub const stood: K = K(894);
    pub const streak: K = K(895);
    pub const stream: K = K(896);
    pub const suggest: K = K(897);
    pub const sup: K = K(898);
    pub const supLost: K = K(899);
    pub const supLostRM: K = K(900);
    pub const supRecovGross: K = K(901);
    pub const supRecovNet: K = K(902);
    pub const supplier: K = K(903);
    pub const supplierReceivable: K = K(904);
    pub const supply: K = K(905);
    pub const surplus: K = K(906);
    pub const switch: K = K(907);
    pub const t: K = K(908);
    pub const taken: K = K(909);
    pub const tap_fallback: K = K(910);
    pub const taper: K = K(911);
    pub const target: K = K(912);
    pub const tell: K = K(913);
    pub const tenOff: K = K(914);
    pub const tenureDays: K = K(915);
    pub const terms: K = K(916);
    pub const test: K = K(917);
    pub const then: K = K(918);
    pub const thin: K = K(919);
    pub const tier: K = K(920);
    pub const tierOf: K = K(921);
    pub const tierRule: K = K(922);
    pub const tiers: K = K(923);
    pub const time: K = K(924);
    pub const timePerOrder: K = K(925);
    pub const timed: K = K(926);
    pub const times: K = K(927);
    pub const tmn: K = K(928);
    pub const to: K = K(929);
    pub const toFixed: K = K(930);
    pub const toGet: K = K(931);
    pub const toISOString: K = K(932);
    pub const toLowerCase: K = K(933);
    pub const toNext: K = K(934);
    pub const toUpperCase: K = K(935);
    pub const today: K = K(936);
    pub const took: K = K(937);
    pub const top: K = K(938);
    pub const total: K = K(939);
    pub const trend: K = K(940);
    pub const trendRaw: K = K(941);
    pub const trim: K = K(942);
    pub const trip: K = K(943);
    pub const trips: K = K(944);
    pub const trueFloor: K = K(945);
    pub const twin: K = K(946);
    pub const txn: K = K(947);
    pub const txnPerDelivery: K = K(948);
    pub const r#type: K = K(949);
    pub const u: K = K(950);
    pub const uncosted: K = K(951);
    pub const uncounted: K = K(952);
    pub const undated: K = K(953);
    pub const under: K = K(954);
    pub const underFloor: K = K(955);
    pub const undo: K = K(956);
    pub const undoes: K = K(957);
    pub const undone: K = K(958);
    pub const unit: K = K(959);
    pub const unitCost: K = K(960);
    pub const unitShare: K = K(961);
    pub const units: K = K(962);
    pub const units14: K = K(963);
    pub const units28: K = K(964);
    pub const units30: K = K(965);
    pub const unitsPerMonth: K = K(966);
    pub const unpriced: K = K(967);
    pub const unsold: K = K(968);
    pub const unsoldFloor: K = K(969);
    pub const unstamped: K = K(970);
    pub const untaken: K = K(971);
    pub const untested: K = K(972);
    pub const up: K = K(973);
    pub const upTo: K = K(974);
    pub const r#use: K = K(975);
    pub const users: K = K(976);
    pub const usual: K = K(977);
    pub const v: K = K(978);
    pub const valueKg: K = K(979);
    pub const valueRM: K = K(980);
    pub const values: K = K(981);
    pub const vaultOutbox: K = K(982);
    pub const vaultReceipt: K = K(983);
    pub const verdict: K = K(984);
    pub const version: K = K(985);
    pub const wF: K = K(986);
    pub const wP: K = K(987);
    pub const wT: K = K(988);
    pub const wV: K = K(989);
    pub const waits: K = K(990);
    pub const waived: K = K(991);
    pub const walks: K = K(992);
    pub const wantBy: K = K(993);
    pub const warn: K = K(994);
    pub const was: K = K(995);
    pub const wasMoved: K = K(996);
    pub const wasPaid: K = K(997);
    pub const wasQty: K = K(998);
    pub const wasTotal: K = K(999);
    pub const wavg: K = K(1000);
    pub const wavgBuy: K = K(1001);
    pub const wavgBuyPrev: K = K(1002);
    pub const week: K = K(1003);
    pub const weeks: K = K(1004);
    pub const weights: K = K(1005);
    pub const what: K = K(1006);
    pub const when: K = K(1007);
    pub const who: K = K(1008);
    pub const whole: K = K(1009);
    pub const wholesaleFrom: K = K(1010);
    pub const why: K = K(1011);
    pub const winBack: K = K(1012);
    pub const winBackFloor: K = K(1013);
    pub const window: K = K(1014);
    pub const won: K = K(1015);
    pub const wonBack: K = K(1016);
    pub const worst: K = K(1017);
    pub const writeOff: K = K(1018);
    pub const writtenOff: K = K(1019);
    pub const writtenOffOn: K = K(1020);
    pub const writtenOffRM: K = K(1021);
    pub const x: K = K(1022);
    pub const y: K = K(1023);
    pub const young: K = K(1024);
    pub const zero: K = K(1025);
}
