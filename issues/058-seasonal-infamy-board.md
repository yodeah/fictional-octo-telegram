---
title: Seasonal Infamy board
status: open
depends_on: []
priority: 4.0
tokens: 5k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** an Infamy board for the month that starts over, so newcomers can win one.

## What happens now

The Infamy board ranks lifetime points: `shade.infamy` against `botInfamy(bot, now)`, which is days since the bot could raid × 4 × its aggression × 5.5. The oldest bots have a 120-day head start.

## What to do

1. `season(now)` = UTC year and month. `shade.season?: { id: string; infamy: number; best?: { id: string; rank: number }[] }`.
2. All Infamy gains go through one helper `addInfamy(shade, n, now)` that adds to both counters. Search for `shade.infamy =` in `pk.ts`, `raid.ts` and `ladder.ts`.
3. A bot's points this month = `botInfamy(bot, now) − botInfamy(bot, start of month)`, with ±40% luck from `hash(name:season)`, so the same bot doesn't win each month.
4. On the board, a switch "This month" and "All time", with the days left.
5. When a month ends, on the next catch-up, record your rank and pay obols by place (top 3, 10, 50), with a Journal line. Several missed months pay once each.

## Watch out for

- The rank at the month's end must be computed at that moment (`botAt(bot, end)`), not at the time you open the game.
- Bots who joined in the middle of the month: `botInfamy` is 0 before they can raid, so the difference is right.

## Done when

- Tests cover the change of month, a player away for two months and the same standings after a reload.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
