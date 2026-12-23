---
title: Longer skill curves
status: open
depends_on: []
priority: 2.0
tokens: 15k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the trades stay worth training for months, not weeks.

## What happens now

`skillLevel(xp)` in `trades.ts` = `min(8, 1 + floor(sqrt(xp / 40)))`: rank 8 at 1,960 XP. Mining tier 8 gives 40 XP every 6 s, so the last rank takes minutes. In the 90-day pacing run, "Hunter with every trade" is at 8/8/8/8. `slayerLevel` = `min(20, …sqrt(xp / 50))` reaches 20 at 18,050 XP. Ranks open metals (8 tiers), so 8 is built in.

## What to do

1. Keep ranks 1–8 as metals and slow them: `xp / 40` becomes a table with the totals 0, 60, 300, 1,000, 3,000, 8,000, 20,000, 45,000. Check with `tools/pacing.js` that a miner reaches rank 4 in about two days and 8 in about three weeks of steady work.
2. Mastery beyond 8: ranks 9–20 on the same XP with a steeper curve. Each gives a small bonus instead of a metal: Mining and Fishing +2% double haul, Cooking and Smithing +2% to keep the material, at rank 20 a cosmetic gold tool and a title.
3. Slayer to 40: every fourth rank past 20 gives +1 point a task, at 30 a choice of two tasks, at 40 a new ware.
4. Split the function: `skillRank(xp)` (1–20) and `metalRank(xp)` = min(8, rank). Go through every use of `skillLevel`: it limits tiers in `supplies.ts`, `trades.ts`, `errands.ts`, `masterworks.ts`, `Workshop.tsx` and `pacing.js`.
5. **Nobody loses a rank:** on the first load after the update, raise each skill's XP to the new total for the rank it had. Mark the save so this happens once.

## Watch out for

- `reinforce` allows a plus up to rank + 1. With more ranks it must keep using `metalRank`.
- The lessons ask for small XP amounts (20 Mining, 20 Smithing) and must stay quick.
- Forging also uses the clock (issue 106 is about its profit). Slower ranks delay income from high metals: compare obols after 30 days.

## Done when

- A migration test for every old rank passes, and the pacing table shows the targets of step 1.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
