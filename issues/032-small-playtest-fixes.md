---
title: Gloam shows only Bloodmarked targets
status: in-progress
depends_on: []
priority: 10.0
tokens: 3k
tags: [open-issue, in-progress]
source: ideas.md
---
**Goal:** the Gloam's target list shows a mix of shades again, not twelve Bloodmarked ones.

## What happens now

Confirmed and worse than reported. `Gloam.tsx` sorts every shade in range with the marked ones first and then keeps 12, so marked shades from the whole
level range push out everyone near you. Measured over 5 worlds, 4 times of day: at combat level 12, 100% of the shown targets are Bloodmarked; at 20, 99–100%;
at 30, 35–65%. The label says nothing, and the targets can be far above you.

Attacking a marked shade also pays the same as any other: `resolveAttack` in `idle/src/rules/pk.ts` calls `goldTaken(..., false)`, while a marked player loses 2.5× as much.

The other half of the old report, two "error fetching the script" messages in `fight.html`, didn't come back in the preview. Nothing to do there.

## What to do

1. Move the list into a pure function `gloamTargets(bots, now, myCL, robbed)` in `pk.ts`: the 9 nearest by combat level, plus up to 3 marked ones within two `bracket(myCL)`, sorted by level.
   No duplicates; fill up to 12 with the next nearest.
2. Pay the Bloodmark's price: pass `botMarked(bot, now)` to `goldTaken` for a win, both in `resolveAttack` and in the "win N obols" line.
3. Tests: at levels 12, 20 and 30 over several seeds, at most a third of the list is marked, the nearest shade is always in it, and a marked victim pays more.

## Watch out for

- Issue 110 orders this list by expected gain afterwards. Only choose the 12 here; leave their layout alone.
- `useOdds` runs trial bouts for every target shown, so keep 12.
- A marked victim's payout is 25% of the purse, capped at 250 × level. Check with a day-20 shade that one win isn't worth more than an hour of hunting; lower the rate for bots if it is.

## Done when

- The new tests pass, and the list in the preview shows both kinds of shade, close to your level.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update the Gloam numbers in `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
