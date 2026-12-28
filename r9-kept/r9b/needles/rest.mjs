/* rest.mjs <kept tree>: the breaks whose change the mover found in several places at once, each said by hand in one: the same change of the law, at the one line that makes it.
   Writes rest.json; write.mjs reads it beside more.json. Each find is seen to stand once in the kept Rust. */
import fs from "node:fs"; const T = process.argv[2], P = (m) => "engine-rs/src/port/" + m + ".rs";
const WAIT = 'if o.get(k::payments).or(|| list![]).some(&|p, _| p.t() && p.get(k::claim).is(s!("waiting"))) {\n            return NULL;\n        }\n        ';
const ACK = "if ackOf(o).t() { dates::from(ackOf(o)) } else { at }", CLAIM = 'let claim: bool = o.get(k::payments).or(|| list![]).some(&|p, _| p.t() && p.get(k::claim).is(s!("waiting"))) || o.get(k::claimed).n0() > 0.004;';
const EVEN = "                            } else {\n                                ", AFTER = "\n                            }\n                        }),\n                );\n                if !s.t() {\n                    return NULL;\n                }\n                let d = s.get(k::date).text();";
const L = [
  ["amend-held", "H2b: an open amendment never asks the order to have followed its row", "stages", "if earlier.some(&|x, _| openOnly(x, book)) {", "if false {"],
  ["admin-undo", "the size is held only to what the order holds out", "stages", "js::max(o.get(k::moved).n0(), js::or0(moved)) - 0.0004", "o.get(k::moved).n0() - 0.0004"],
  ["admin-undo", "a settled order is restated while a claim waits", "stages", WAIT + "let told = ", "let told = "],
  ["order-follows-row", "a claim waiting does not hold the order", "stages", WAIT + "let qty: f64 = ", "let qty: f64 = "],
  ["cash-hold-stale", "a claim of theirs waiting is ignored", "stages", CLAIM, "let claim: bool = false;"],
  ["cash-hold-stale", "the claim read from the claimed figure alone", "stages", CLAIM, "let claim: bool = o.get(k::claimed).n0() > 0.004;"],
  ["engine-stages", "an early handover no longer redates its row", "stages", "let was = if moved > 0.0 { redateFrom(order, date) } else { EMPTY };", "let was = EMPTY;"],
  ["partner-friend", "restateTap holds an agreed friend's order to the Floor", "stages", `dayOf(o, ${ACK})`, 's!("2000-01-01")'],
  ["friend-roads", "F4 restateTap reads an order for a friend with no row on today, not its Accept's day", "stages", `dayOf(o, ${ACK})`, "dayOf(o, at)"],
  ["partner-held", "restateTap reads the Floor again", "stages", `if onRow.t() { onRow.get(k::customer) } else { partyOnBook(o, o.get(k::code)) },\n                if onRow.t() { onRow.get(k::date).or(|| NULL) } else { dayOf(o, ${ACK}) },`, "NULL,\n                UNDEF,"],
  ["order-changes-v4", "V2b: their credit comes down too", "stages", "let paid = if has.get(k::paid).t() { body.get(k::paid) } else", "let paid = if has.get(k::paid).t() { V::num(body.get(k::paid).n() - o.get(k::credit).n0()) } else"],
  ["floor-nrs", "a gift is not counted", "snapshot", "if s.get(k::goodwill).t() {\n                gifts.set(js::add(gifts.get(), q));\n                return;", "if s.get(k::goodwill).t() {\n                return;"],
  ["floor-nrs", "a written-off row is not counted", "snapshot", "                off.set(js::add(off.get(), q));\n", ""],
  ["floor-nrs", "the snapshot hands the stack no share", "snapshot", "if nr.t() { obj! { nrs: nr } } else { obj! {} },", "obj! {},"],
  ["floor-nrs-anchor", "the book's own lock is not read", "snapshot", "let lock = C.get(k::R).get(k::RULES).or(|| obj! {}).get(k::lockDays);", "let lock = V::num(4.0);"],
  ["median-dynamic", "D11 dynamicOf keeps nothing", "snapshot", 'viaMemo(C, cat!["dyn|", p, "|", t], ', 'viaMemo(obj! {}, cat!["dyn|", p, "|", t], '],
  ["median-dynamic", "D11 coverOn keeps nothing", "snapshot", 'viaMemo(C, cat!["cover|", p, "|", t], ', 'viaMemo(obj! {}, cat!["cover|", p, "|", t], '],
  ["median-dynamic", "D15 the margin at scale 1, not today's", "snapshot", "(x.n() * fT - c) * ", "(x.n() - c) * "],
  ["median-dynamic", "D17 a dynamic day lifts nothing", "snapshot", "if js::abs(f.n() - 1.0) > 1e-9 {\n                            obj! { dynamic: obj! { f } }", "if false {\n                            obj! { dynamic: obj! { f } }"],
  ["median-dynamic", "D2 no lot reads a base of nought", "pricing", "V::num(centre.n() * blend.n() / anchor)\n    } else {\n        centre\n", "V::num(centre.n() * blend.n() / anchor)\n    } else {\n        V::num(0.0)\n"],
  ["median-limit", "L14.5 no lot in the window reads a base of nought", "pricing", "V::num(centre.n() * blend.n() / anchor)\n    } else {\n        centre\n", "V::num(centre.n() * blend.n() / anchor)\n    } else {\n        V::num(0.0)\n"],
  ["price-band-market", "the shelf takes no lot", "snapshot", "shelf.set(js::add(shelf.get(), l.nth(1.0)));", "shelf.set(js::add(shelf.get(), V::num(0.0)));"],
  ["price-band-market", "the target is not held", "snapshot", "clampN(js::add(sp, if acts { pc.get(k::pts) } else { val!(0.0) }).n(), lo, hi)", "js::add(sp, if acts { pc.get(k::pts) } else { val!(0.0) }).n()"],
  ["price-band-market", "the moved Median keeps no running rate", "pricing", "rM.set(z.get(k::rate).n());\n                mM.set(z.get(k::mg));", "rM.set(f64::INFINITY);\n                mM.set(V::num(-f64::INFINITY));"],
  ["price-band-market", "the snapshot carries no move", "snapshot", "if m.t() {\n                                obj! {\n                                    market: objects::assign_all(", "if false {\n                                obj! {\n                                    market: objects::assign_all("],
  ["price-band-customers", "C8 the suggestion reads the test's sales", "snapshot", "                            && !inTest(x).t()\n", ""],
  ["price-band-customers", "C10 the snapshot says no test", "snapshot", "if t.t() {\n                                obj! { test: ", "if false {\n                                obj! { test: "],
  ["align", "A7 the day's curve built on today's points", "snapshot", "objects::merge(&[P, obj! { tierRule: ruleOn(C, p, d, b) }, L])", "objects::merge(&[P, L])"],
  /* two rows of one day: the later stands last, and is read; told apart the other way round, the earlier is */
  ["align", "A5 the earlier row of a day read", "snapshot", EVEN + "0.0" + AFTER, EVEN + "-1.0" + AFTER],
  ["lift-pct", "the running rate is the target each time: nothing keeps it from rising", "pricing", "let rate: f64 = js::min(r, top / q.n());", "let rate: f64 = top / q.n();"],
  ["lift-pct", "the walk drops the margin lift: 12.5 unit comes down to the 960 the multiple alone gives, and a margin falls across the grid", "pricing", "                if mg.n() > -f64::INFINITY {\n                    p = js::max(p, up(js::add(fb, mg).fix(2)));\n                }\n", ""],
  ["assoc-reward-walk", "the account keeps the old count", "position", "                earned = walk.get(k::earned);\n", ""],
  ["contact-log", "W2 money keys let through", "position", 'if keys.some(&|k, _| regex::test(CONTACT_MONEY, "i", k)) {', "if false {"],
  ["loans-by-sales", "E4 a sale reaches a loan lent after it", "position", "                            if r.get(k::day).lt(x.get(k::from)) {\n                                break 'turn;\n                            }\n", ""],
  ["loyalty-walk", "no scheme still walks", "position", "let sch = loyalScheme(book);\n        if !sch.t() {\n            return NULL;", "let sch = loyalScheme(book);\n        if !sch.t() {\n            return obj! { walks: FALSE };"],
  ["partner-reward", "a unit after an earlier order fell to the gate is said to have lost its payment", "apply", "&& crossesUngated(eb, code, rid) >= ord", "&& false"],
  ["partner-reward", "a unit beside a routine gated order says an earlier order counts nothing", "apply", "\n                    && crossesUngated(eb, code, rid) >= ord", ""],
  ["partner-reward", "the gate is blamed wherever the walk with the gate off crosses at all (the count compare put back to a boolean)", "apply", "crossesUngated(eb, code, rid) >= ord", "crossesUngated(eb, code, rid) > 0.0"],
  ["partner-reward", "crossesUngated answers whether, not how often (its count put back to the old boolean)", "apply", "w.get(k::crossings).or(|| list![]).filter(&|x, _| x.get(k::rid).same(rid)).len()", "js::nb(w.get(k::crossings).or(|| list![]).some(&|x, _| x.get(k::rid).same(rid)))"],
  ["loyalty-fold", "a customer made an associate keeps the unit waiting", "apply", "            s.t() && s.get(k::rewardOf).t() && s.get(k::loyal).t() && position::ownerCode(s.get(k::customer)).same(code)\n", "            false\n"],
  ["loyalty-fold", "STALE gives no reason", "apply", "js::called(whyOf)(s.get(k::rewardOf), held.at(s.get(k::rewardOf))),", '"its payment was undone",'],
  ["maker-registration", "legacy hand-fold trades acquire the Counter prerequisite", "apply", "                || !({\n                    let t3 = item.get(k::entry);\n                    if t3.nil() {\n                        UNDEF\n                    } else {\n                        t3.get(k::makerRequest)\n                    }\n                })\n                .t()\n", ""],
  ["maker-registration", "Maker purchase amendments acquire the new-trade prerequisite", "apply", "                || !({\n                    let t = {\n                        let t2 = item.get(k::entry);\n                        if t2.nil() {\n                            UNDEF\n                        } else {\n                            t2.get(k::payload)\n                        }\n                    };\n                    if t.nil() {\n                        UNDEF\n                    } else {\n                        t.get(k::mode)\n                    }\n                })\n                .is(s!(\"new\"))\n", ""],
];
const REST = L.map(([m, name, mod, find, replace]) => ({ manifest: m + ".mutations.json", name, file: P(mod), find, replace }));
const bad = []; for (const h of REST) { const l = JSON.parse(fs.readFileSync(`${T}/test/${h.manifest}`, "utf8")).filter((m) => m.name === h.name).length, n = fs.readFileSync(`${T}/${h.file}`, "utf8").split(h.find).length - 1; if (l !== 1 || n !== 1) bad.push([h.manifest, h.name, l, n]); }
const left = JSON.parse(fs.readFileSync(new URL("./left.json", import.meta.url), "utf8")), has = new Set(REST.map((h) => h.manifest + "|" + h.name));
fs.writeFileSync(new URL("./rest.json", import.meta.url), JSON.stringify(REST, null, 1)); console.log(REST.length, "written;", bad.length ? "NOT AS THEY SHOULD BE:\n" + bad.map((b) => JSON.stringify(b)).join("\n") : "each stands once");
console.log("still to say:\n" + left.filter((r) => !has.has(r.manifest + "|" + r.name)).map((r) => "  " + r.manifest + " " + r.i + " | " + r.name).join("\n"));
