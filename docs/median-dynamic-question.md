# The dynamic Median: the build question and the NRS re-run (14 Dec 2026)

Built: v1628, 18 Dec 2026. What stands is in `docs/DESK.md`, "The dynamic Median"; this page keeps the question, the rule's options and the figures
behind his choice, which the engine's comments cite.

## The question as put (13 Dec 2026, 18:20 MYT)
> Your calibrated rule, re-run on the 13 Dec Book (10 Nov to 12 Dec, 94 sales) and rechecked by Opus (none of 54 figures differ): 1 unit is 125 when lots cost 700, eased by your 28-day lot blend (693.75 today, so the base is 123.88), plus demand and stock only on unusual days. Today both fire (sales 40% above usual, stock at 0.2 days against a usual 0.55). The non-revenue salt loss to date is about 8,446 (163.98 units, 8.2% of Hold's yearly margin). Build which?

| Option | What it does and what it costs |
|---|---|
| **Demand from +20% (recommended; chosen)** | Rule S3b. Demand adds nothing until sales run 20% above their 56-day pace and adds the full 15 at 60% above. On 13 Dec: 1 unit 140, 5 units 540, 12.5 units 1,115 (Hold: 125, 485, 1,000). Over the window 1 unit averaged 137 (125 to 150), never under 125. If sales hold: +1,815 in 33 days (about +20k a year), 109% of the period's NRS cost, the whole loss repaid in about 5 months. If each 1% rise loses 1% of sales: +814, 11 months. About nil at 2%; -742 at 3%. |
| Demand from +10% | Rule S3a. Demand starts at 10% above its usual pace and is full at 50%. On 13 Dec: 145, 555, 1,145. Window average 139. +2,135 / +944 / -46 / -869 on the same four cases; the whole loss repaid in 4.3 or 9.7 months. |
| Softer: adders up to 10 | Demand and stock add up to 10 each instead of 15. On 13 Dec about 135. Needs a fresh re-run and a second answer before building. |
| Keep Hold | Nothing built. 1 unit stays 125 (120 that week, with the price test) whatever demand and stock do. |

### The rule the options share (his decisions of 09 Dec 2026)
- **Base:** 1 unit is 125 when the 28-day lot blend is 700 for 12.5 units, and moves in proportion to it: base = 125 x blend / 700. The blend is his 10/60/30 weighting (0 to 50th percentile 10%, 51st to 75th 60%, 76th to 100th 30%) of the purchase price a unit, freight out, of the salt lots landed in the 28 days to the day. With five 600 lots landed since 08 Dec, the blend still read 693.75 on 13 Dec, so cheap lots move the base little.
- **Demand:** the engine's own pace ratio (14 days against 56), adding up to 15 at 1 unit; the threshold is the question above.
- **Stock:** the day's cover against its own usual (the median daily cover of the 56 days before): nothing at half the usual or more, 15 at a quarter or less, a straight line between.
- **Scale:** the whole band (Median curve with his points, the low curve, the Ceiling) moves by the day's 1-unit price over 125, so every size, and every customer's own %, keeps its place. Partners keep their schedule; the Floor stays on COGS.
- **At once**, no daily step. The price test is retired with the build; his switch off sets both adders to nought. His dial (10 either way) is a second version.

## My recommendation: S3b, demand from +20%
The option he chose is the one I would choose, for four reasons.
1. **A typical day adds nothing.** The calibration's aim (his 09 Dec answer) was adders only on unusual days. At a +10% threshold demand fires on ordinary noise; at +20% it needs a real run of sales.
2. **It keeps most of the gain for less risk.** At fixed volume S3b earns 85% of S3a's gain (1,815 against 2,135 in 33 days) at 5 less a unit on the day, and loses less if customers turn out price-sensitive (-30 and -742 against -46 and -869 at elasticity -2 and -3).
3. **Price sensitivity cannot be measured yet.** Every option breaks even at an elasticity of about -1.95. The 1-unit price test reads the wrong way round (stock ran short in its down weeks), and at about 0.8 one-unit orders a day an eight-week test could only detect an elasticity of 7.4 or more. With that unknown, the smaller of the two rules that make money is the safer one.
4. **The other two cost more than they give.** Softer adders need another re-run and another answer before anything moves. Keeping Hold leaves about 20k a year unearned (estimate, if sales hold) and recovers none of the NRS loss.

The caveat stands for every option: all the gains assume sales hold or fall gently. If each 1% rise loses 2% of sales or more, every rule earns less than Hold. The first weeks of sales after the ship are the first real evidence.

## The figures behind it
Window 10 Nov to 12 Dec 2026 (33 days, 94 sales), the Book export of 13 Dec. Every amount figure is an estimate: margin at fixed volume or at an assumed elasticity, annualised by 365 / 33. Verified against the simulator's `results.json` (blocks `S3` and `nrs`) on 14 Dec 2026.

| Rule | Gain over Hold, sales hold (ε 0) | ε -1 | ε -2 | ε -3 |
|---|---|---|---|---|
| S3b, demand from +20% | +1,815 / 109% / 5.1 months | +814 / 49% / 11.3 months | -30 / never | -742 / never |
| S3a, demand from +10% | +2,135 / 128% / 4.3 months | +944 / 57% / 9.7 months | -46 / never | -869 / never |
| B (place in the band, 08 Dec) | +760 / 46% / 12.1 months | +361 / 22% / 25.4 months | -17 / never | -376 / never |
| K +0.50 (a flat lift, 08 Dec) | +1,455 / 88% / 6.3 months | +676 / 41% / 13.6 months | -39 / never | -694 / never |

Each cell: the window's margin gain over Hold / that gain as a share of the window's NRS cost / months to repay the whole NRS loss to date out of the yearly gain. Hold's window margin: 9,263.95 (102,465 a year).

The day's reading on 13 Dec, by the engine's own functions: blend 693.75, base 123.88, pace 1.40 (demand +7.57 under S3b), cover 0.2 days against a usual 0.55 (stock +8.18), 1 unit 139.64, walked to 140. Over the window under S3b: 1 unit moved by 5 or more on 16 days (Hold 4); it sat under, at and over 125 on 0, 13 and 20 days.

## The NRS recovery re-run
His first ask named recovering the cost of non-revenue salt (NRS) as one goal. The 08 Dec results left `monthsToRecoverNRS` empty for every rule; the hand-off session asked for it before the build question, and the 13 Dec re-run filled it.
- **Definition:** units that left and earned nothing (the count shortfall, gifts and reward units, written-off units; a unit settled in kind counts as paid), as the engine's `nrsShare` measures them.
- **In the window:** 31.75 units (shortfall 16.75, reward 9.5, written off 5.5), 1,662.56, 17.9% of Hold's window margin. Reward and write-off rows at their stamped lot cost; the shortfall at the FIFO cost of 51.14 a unit. Counts alone say 48.3 units.
- **The whole loss to date** (the Book's NRS block at the 11 Dec count): 163.98 units (shortfall 131.09, gifts 24.89, written off 8), 8,445.86 (8,385.60 if all at the FIFO mean), 8.2% of Hold's yearly margin.
- **Against the hand-off session's estimate** (175.23 units, about 9,319, 10.2%, about 33 months at +10 band points): superseded. The 11 Dec count re-measured the shortfall at 131.09 units against 143.34, and the re-run costs each part at its own lot cost.
- **Under S3b:** the whole loss is repaid in about 5.1 months if sales hold, 11.3 months if each 1% rise loses 1% of sales, never at 2% or 3%.
- **What no price rule fixes:** the largest part is the count shortfall, a stock-control matter. A higher Median only pays for it.
- **Where the figures are:** the simulator's `results.json` and its report, laptop only, beside the build brief in the director session's notes.

## The cloud rebuild (18 Dec 2026)
The laptop branch below was lost with the laptop on 17 Dec 2026. His card pick of 18 Dec ("Accounts first, then the Median") approved rebuilding it in the cloud, from this record and Fable's plan.
- **Start date:** `since` is the ship day, 18 Dec 2026 (point 1 below: re-dated). The price test ends there too, through one function, `testEnd`, so the rule holds no `until` of its own.
- **Same figures:** on a copy of the 13 Dec book (`test/fixtures/book-1213-salt.json`) the engine reads blend 693.75, base 123.88, demand +7.57, stock +8.18, 1 unit 139.64, and quotes 75, 140, 540 and 1,115 at half a unit, 1, 5 and 12.5 (70, 125, 485 and 1,000 at scale 1).
- **Point 2:** the re-struck fixture differs from the old one in one path only, the rule's `dynamic` block; no figure moved.
- **Point 3:** the price test's card leaves the Desk from its end, as defaulted.
- **The newest point at each size** alone is read (the Opus review's low-to-medium cost), memoised a day.
- **A trap found on the way:** switched off, the first build still read the pace and 57 restock plans to say nothing; on the suite's frozen book (switch off) that made Desk sections up to ten times slower, and the suite ran past 30 minutes. Off now reads the blend alone.
- **Reviews (18 Dec 2026):** Fable ("ship after M1 and M2") and Opus at max ("ship after H1 and M1 to M5"). Fixed: past sales are placed on their own day's band in the suggested lift and read at scale 1 in the 90-day reading (Fable M1 and M2, Opus M1); a point's reason no longer says it holds whatever a lot costs (H1); the scorecard's row over a week that straddles `since` (M2); the replay opened outside a render reads in one memo (M3); Approve says Demand and stock off and on (M4); the Desk's headline is the day's own quote (M5); and the words of the Lows (from the next publish, each up to 15, the lot size and the usual's days, the Ceiling at scale 1). Left for him: a clamp on f (Fable L1) and whether a day with no lot should snap to 125 (L2).
- **Checks:** `test/median-dynamic.mjs` (D1 to D17) and `test/median-dynamic-show.mjs` (S1 to S7), each red under its own mutations. The mechanism is in `docs/DESK.md`.

## The limit (21 Dec 2026)
His word of 20 Dec 2026, typed in the project: "Can I limit the demand, supply, and any other factors that affect the dynamic pricing to be limited to +- 20? The median price should be 120, while the min and max should be 100 and 140 respectively. Plan based on this idea, on how the engine should be adjusted. Then, align their % back into each Customers." He had typed a 1-unit point of 120 that day. His pick of the plan the same evening: "Build both as planned" (the limit first, then an Align control on Salt Admin for Their %).
- **The rule:** `dynamic.limit` `{from, rm: 20, round: 5}`. From `from` the centre is his newest priced point at 1 unit as of the day (125 where he has typed none); the base is the centre times the blend over 700; base, demand and stock are summed to 2 places, taken to the nearest 5 and held within 20 of the centre. That is the day's 1 unit, and the band is scaled by it over the centre.
- **Read as (my reading, in the plan he picked):** the limit holds the day's 1 unit after every factor is summed, not each factor on its own; 120 is the centre because it is his typed point, so a later point at 1 unit moves the limit with it.
- **A day before `from` is untouched:** it reads as it was quoted, so past sales keep their own day's band. This answers Fable's L1 of 18 Dec (no clamp on f).
- **On the book of 20 Dec:** base 117.70, demand 12.85, stock 15, 145.55 in all, held at 140 (it quoted 145 that day, before the limit).
- **Not built:** a cut when sales run slow. The factors only add, so under 120 the price moves on lot cost alone.
- **Review (21 Dec 2026, Fable, read only):** no High. M1: a past sale is read at its day's scale on his points as they stand today, so a point at 1 unit typed later re-reads past days' bands at 1 unit; kept as the replay's own rule ("today's cost and posts"), said in `docs/DESK.md` and held by L15, since a past day's own reading never moves. M2: the centre is 120 only while his point of 20 Dec is on the Book, read back before landing. Applied: the drafter's reading of a new centre moved into the pricing engine (`dayBase`, `dayLimitOn`), one key for a size in both centre readers, the start day pinned, checks for no lot, a rule of 0, a point with no multiple and a centre the walk does not quote. Left: a point at 1 unit asked the day before the limit starts keeps the words of 18 Dec (one night at most).
- **Checks:** `test/median-limit.mjs` (L1 to L15), each red under its own mutations. The mechanism is in `docs/DESK.md`, "The Median's limit".

## Where the laptop build stood (lost with the laptop, 17 Dec 2026)
- **Built:** five commits on `claude/median-dynamic`: the engine (`760c9a8d`), its checks D1 to D8 (`bab03903`), the Desk's market card and Salt Admin's market part (`40d58ae5`), `docs/DESK.md` (`6d0db5a3`) and the Opus engine review's five findings applied (`7d009edd`). On 13 Dec the engine read the same day's figures as the simulator to 2 places (140, 540 and 1,115).
- **Reviewed:** the Opus engine review's five findings are closed, re-checked by the same reviewer, which raised one new low-to-medium cost (every point he ever typed is re-read each day, superseded ones included). The Opus display review said Ship with five low findings; the director took three as word fixes.
- **First full suite on the finished, unbumped tree:** 14,497 passed, 13 failed in six sections (2,785 s side by side). Four failed because the pinned frozen-book snapshot (`test/fixtures/pricing-before-s1c.json`) lacked the rule's new `dynamic` block and the price test's `until`; one on a new count-of-days printer; one ("Restock keeps the plan in view") counted 174 plans for 3 books.
- **Left uncommitted** in nine files: the re-struck fixture, the three word fixes, the newest-point-only fix and re-aimed checks. Run alone afterwards, the six failed sections, the needle, Hold and banned-word sections passed, and every mutation of the two new sections turned a check red (21 and 19). "Restock" passed alone with no change aimed at it: unexplained.
- **Not yet done:** commit those files, a full suite on the finished tree, Fable's review of the whole diff (it prices), the queue check, merge origin's newer Book export (`ef2fe830`), bump, push, prove live.

## Points for the resumed build (not his decisions)
1. **The start date.** The rule's `since` and the price test's `until` are both `2026-12-13`, written for a 13 Dec ship. The plan applies the rule from the ship day. Re-date both to the ship day, and re-strike the pinned fixture to match, or prove that nothing priced or stamped between 13 Dec and the ship moves. Recommendation: re-date.
2. **The re-struck fixture.** Its checks pin "what the master gave before any of this moved". Only two paths differ (the `dynamic` block and `test.until`) and no figure. The reviewer of the fixes should confirm that nothing else moved.
3. **The price test's results table.** The display reviewer flagged as a question for him that the table of up weeks against down weeks leaves the Desk with the test's card. The director took it as part of retiring the test. Default: it goes, since its reading has the wrong sign; he can ask for it back as "ended" with its dates.
