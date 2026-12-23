---
title: 2v2 PK in the Gloam target list
status: open
depends_on: []
priority: 7.5
tokens: 4k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** hunt any Gloam target 2v2 with your Sworn, not only the ladder.

## What happens now

The work is mostly done: `attack(bot, mode)` in `Gloam.tsx` already supports `'2v2'`, with `swornFighter` for your side and `swornFor(bot.name, v.level, seed)` for theirs, and `resolveAttack` pays the same way. Only the ladder's Challenge button passes the mode. Rows in the target list call `attack(v.bot)`, which is 1v1.

## What to do

1. A switch above the list: "Alone" or "With your Sworn", remembered while the tab is open and disabled with a hint until you have a Sworn.
2. The Attack button uses the mode. With the Sworn, the row also shows who fights beside the target (`swornFor`'s name).
3. The odds: `useOdds` runs `trialSlots`, which is 1v1. Add the mode to `trialSlots` and `trialBout` (`odds.ts`) and to the hook's cache key.
4. Pay: Infamy the same, obols × 0.6, since your Sworn takes a share. Say so in the row.
5. Tests: the shown odds and the real attack use the same line-up, and the 2v2 pay is right.

## Watch out for

- In `attack`, a win against a ladder shade also claims its rank (`claimLadderRank(s, mode, rank)`). With the mode this moves the 2v2 ladder too, as intended.
- Trial bouts with four fighters take two to three times as long: 8 bouts × 12 targets. Measure it; if it is over a second on a phone, run 4 bouts.

## Done when

- A 2v2 attack from the list plays, pays and is recorded, and the odds change with the switch.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
