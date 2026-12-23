---
title: Bestiary
status: open
depends_on: [115]
priority: 3.8
tokens: 8k
tags: [open-issue, blocked]
source: ideas.md
---
**Goal:** a bestiary: a page per enemy with your kills, its lore and small lasting rewards.

## What happens now

The save only has a total, `shade.kills`. Issue 115 adds `shade.slain`, the count per enemy; this issue builds on it. `EnemyDetails` in `Hunt.tsx` shows the picture, odds and drops. The Encyclopedia has no pages for enemies.

## What to do

1. `idle/src/rules/bestiary.ts`: for each of the 19 enemies a line or two of lore, and ranks at 100, 1,000 and 5,000 kills.
2. Rewards by rank: at 100 its full drop list with odds opens on the page; at 1,000 +1% XP against it; at 5,000 a further +1% and its name in gold. Apply the XP in `shadeHunt`, not in `huntInfo`, so bots don't change.
3. `shade.firstSlain?: Record<string, number>` for the date of the first kill, filled from now on. Older kills show "before the ledger was kept".
4. A "Bestiary" section in the Encyclopedia with `EnemyPortrait`s in a grid by zone; unseen enemies as dark outlines. A tap opens the page. Link to it from the enemy dialog on Hunt.
5. Count the Catacombs' six creatures too, from `run.kills` if the kind is known; otherwise leave them out and say so.
6. Tests: ranks, XP bonus, and an old save without the counts.

## Watch out for

- Hiding the drop list until 100 kills must not take away what the dialog shows now (`Drops`): only unique odds are held back.
- `info` in `advance` is computed once per hunt: compute it again when a rank is reached.

## Done when

- All enemies have a page, and reaching 100 kills in the preview changes it.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
