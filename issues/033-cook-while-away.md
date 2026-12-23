---
title: Cook while away
status: open
depends_on: []
priority: 4.3
tokens: 7k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the hearth cooks the catch by itself, so a long hunt with a fishing line out also makes meals.

## What happens now

Mining, fishing and the anvil run on timers while you are away: `gather` in `gathering.ts` and `forgeWork` in `trades.ts`, both called from `advance` in `farm.ts`. Cooking is the only trade done by hand: `cook` in `supplies.ts` turns
all raw fish of one kind into food at once. Eight tiers of raw fish mean eight taps, and none of it happens overnight.

## What to do

1. Add `shade.hearth?: { tier: number; nextAt: number } | null`: "Keep the hearth burning" for one kind of fish at a time.
2. Add `hearthWork(shade, from, to, cooked)` in `supplies.ts`, shaped like `forgeWork`: every 8 s (the pace of fishing, `FISHING_INTERVAL`) take one raw fish of that tier, roll `burnChance`, add food and the same 6 × tier XP. It waits
   while there is no fish or no room and never works the wait off later.
3. Call it from `gatherThrough` in `advance`, after `gather`, so fish caught in the span can be cooked in the same span. Add `cooked` and `burned` to `Report` and to the "While you were away" card.
4. In `Cooking` (`Hearth.tsx`), add the switch next to the existing "Cook all" button. Keep "Cook all": it is instant and still useful.
5. Tests: the same result for one 24 h span as for many short ones; stops with a full Pack; XP equals cooking by hand.

## Watch out for

- `advance` uses its own `Rng` copied from `shade.rng` and writes it back at the end. Give the hearth its own seed (`hash` of the shade's seed and a counter), or the hunt's drops change and one of the two states is lost.
- `shade.fed` and rations: don't eat or change what the hunt runs on.
- Time spent must not exceed the offline cap; using `advance`'s span guarantees it.

## Done when

- A shade left fishing for eight hours comes back to cooked food and a line saying how much burned.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update the trades section of `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
