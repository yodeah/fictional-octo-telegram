---
title: Keep raids to a few a day at every level
status: in-progress
depends_on: []
priority: 10.0
tokens: 4k
tags: [open-issue, in-progress]
source: tasks.md
---
**Goal:** a raid is an event worth watching, at level 100 as much as at level 20.

## What happens now

The design ([plan §5.8](../docs/idle-rpg-plan.md)) expects about one attack a day, two or three while Bloodmarked, from a
bracket of about 20 shades. `inReach()` in `idle/src/rules/raid.ts` has no lower bound, so every bot at or below your combat
level can raid you. `pickChance()` still weighs your purse against only 19 others, so a rich shade is picked nearly every time.

Measured with `catchUpWithRaids` over 24 hours, unmarked, world seed 7. The purses are test values:

| Shade | Combat level | Purse | Raids in 24 h | Driven off |
| --- | --- | --- | --- | --- |
| Level 22 archer | 11 | 21,000 | 14 | 7 |
| Level 38 mage | 16 | 140,000 | 41 | 33 |
| Level 52 tank | 21 | 990,000 | 126 | 88 |
| Level 90 mage | 33 | 12.3M | 272 | 249 |
| Level 100 blade | 37 | 98.8M | 300 | 267 |

At level 100 the away report was 12 screens long on a phone, with 135 entries for rivals. Only the last 10 raids can be
rewatched. Each one driven off pays 3 Infamy, so staying away earned about 800 a day.

## What to do

1. Give attackers a lower bound: a bot raids only when your combat level is within two brackets of its own (`bracket()` in
   `rules/pk.ts`).
2. Add a daily cap per UTC day, checked before a bout is simulated: 3 unmarked and 6 while Bloodmarked. Keep the day and the
   count in `shade.pk`, so live play and time away give the same raids.
3. Tune the pick chance so that the median day has 1 raid unmarked and 2 to 3 while marked, from level 20 to 100. Put the
   numbers in named constants beside `BOT_BRACKET`.
4. Add a small table tool or test that prints raids a day for the five shades above.

## Watch out for

- The same span must give the same raids whether it is played in one step or in many. Test 24 hours at once against 96 steps.
- Take candidates in time order. Don't let the cap favor bots by their place in the list.
- The 72-hour protection and `botProtected` stay as they are.
- The top shades have few rivals near them. If two brackets leave nobody, take the nearest ones below.
- Fewer raids means less Infamy and less loss. Compare the Infamy board and the purse after 30 days before and after, and
  write both down.

## Done when

- The table above reads 0 to 3 raids for every unmarked row, and no marked day has more than 6.
- The away report for the level 100 shade fits in three phone screens.
- Existing raid tests pass, or change only where they fixed the old counts. `docs/mechanics.md` lists the bound and the cap,
  and the Encyclopedia says how often to expect a raid.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Set a level 90 save's `lastSeen` back a day and read the report. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove this
idea's row from [ideas.md](../ideas.md).
