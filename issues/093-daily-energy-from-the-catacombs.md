---
title: Daily Energy bonus from the Catacombs tab
status: open
depends_on: []
priority: 5.0
tokens: 2k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** opening the Catacombs gives the daily +2 Energy too, once a day in all.

## What happens now

`claimDailyEnergy(shade, now)` in `energy.ts` is safe to call as often as you like: it pays once per UTC day and remembers it in `pk.bonusDay`. Only `Gloam.tsx` calls it, in a `useEffect` when the tab opens. The Catacombs spend the same Energy, and a player who only runs
those never gets the bonus.

## What to do

1. Move that effect into a small hook `useDailyEnergy(game, say)` and use it in `Gloam.tsx` and in `Catacombs` (`idle/src/ui/catacombs/Lanternfall.tsx`). Word the message for both: "Daily Energy: +2."
2. In the Catacombs, call it only from the entrance screen, not during a run.
3. Correct the comment on `DAILY_ENERGY` and the wording in the Encyclopedia and `docs/mechanics.md` ("first visit to the Gloam").

## Watch out for

- Practice mode (`#catacombs`) has no shade: don't call it there.
- Below combat level 10 the Gloam is closed, but the Catacombs open at level 5. The bonus then starts earlier; that is intended.

## Done when

- A test shows the second claim on the same day pays nothing, and in the preview either tab pays it once.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors.  Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
