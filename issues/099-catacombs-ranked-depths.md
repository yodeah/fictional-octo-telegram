---
title: Ranked Catacombs depths past III
status: open
depends_on: []
priority: 2.5
tokens: 12k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** something below the Pale Descent: the same three dungeons, harder with each depth, with a rank to show for it.

## What happens now

`DUNGEONS` has three entries with a `scale` (0.74, 0.92, 1.13) that multiplies creature life and damage. After clearing III there is no harder goal. `CatacombRecord` keeps `cleared`, `best` and `runs`.

## What to do

1. `run.depth` 0 by default. Clearing dungeon III opens depth 1; clearing a depth opens the next. The player picks the depth on the dungeon card.
2. Each depth multiplies `scale` by 1.08 and adds one rule, in this order: more elites, fonts heal 25%, bosses start their second phase at 75%, creatures 10% faster; after that only the scale.
3. Pay: XP stays at the base (it is a share of the level, and `tools/pacing.js` must not move), obols +15% a depth, better boon rarity by two points a depth.
4. `record.depth: [n, n, n]`, the deepest cleared per dungeon. A "Depths" board on Highscores ranks it, with bots from `botDepth(bot, level)`, drawn from the name and capped by level.
5. Extend `tools/catacombs.ts` with `--depth` and print the clear rate for depths 1, 3, 5 and 8 at level 90.

## Watch out for

- Saved runs without `depth` count as 0.
- `tests/catacombs-balance.test.ts` covers depth 0 only; add a test that clear rates fall with each depth and depth 1 is at least 60% of depth 0.
- The `Dungeon` numbers are read in several places (`creatureSlot`, `pay`, the cards): add one helper `scaleOf(run)`.

## Done when

- A level 90 sample shade clears depth 1 in most tries and depth 8 almost never, and the board shows you among the bots.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Play depth 1 in the preview. Update `docs/catacombs.md`. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
