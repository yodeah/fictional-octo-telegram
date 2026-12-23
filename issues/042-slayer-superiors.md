---
title: Slayer superiors
status: open
depends_on: [39]
priority: 6.0
tokens: 5k
tags: [open-issue, blocked]
source: ideas.md
---
**Goal:** a Slayer task sometimes calls up a superior: a stronger version of the quarry with a big reward.

## What happens now

`countKill` in `slayer.ts` counts task kills and pays `slayerXpPerKill`, points and essence. Every kill on a task is the same. Issue 039 adds elite spawns to `advance` in `farm.ts`; superiors use the same way of deciding a kill's variant.

## What to do

1. Add `superior` to the variants of issue 039: only on a task, 1 in 60 kills, never the last kill of the task, from Slayer 5 on.
2. It takes 3× as long and hurts 1.4× as much (capped below `DANGER` as for elites), and pays 8× Slayer XP, 5× XP, one soul essence for sure and one roll on the enemy's unique table at 10× odds.
3. Names: "Elder", "Risen" or "Many-chained" plus the enemy's name, by zone.
4. A Journal line and its own line on the away card. The live view shows it larger with a red ring.
5. A test on 100,000 simulated task kills: 1 in 60 within 10%, and Slayer XP an hour up by about 10–12%.

## Watch out for

- `uniqueDrops` odds: 10× only for this one roll, through `dropTable`'s lines, so nothing drops that the enemy doesn't have.
- The Slayer level curve ends at 20. The extra XP shortens it: note the change in days in `tools/pacing.js`.

## Done when

- Tests pass and a superior can be watched in the preview.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
