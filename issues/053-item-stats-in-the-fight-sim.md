---
title: Item stats in the Fight Sim
status: open
depends_on: []
priority: 4.0
tokens: 5k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the Fight Sim says what each weapon, shield and armor does while you choose it.

## What happens now

`buildLoadouts()` in `idle/public/engine/main.js` makes one row of `<select>`s per fighter with `choice(label, options, value, change)`. The options are names only. All numbers are in `HadesData`: weapons have `damage`, `reach`, `windup`, `recover`, `stance`, `twoHanded`, `heavy` and `alt`; shields `defense`, `mobility` and
`durability`; armors `defense`, `mobility`, `style`, `power` and `taken`.

## What to do

1. A function `statLine(kind, key)`: for a weapon "39 damage · 1.2 s a swing · reach 2.5 · two-handed · Whirlwind"; for a shield "20 defense · −3% speed · breaks after 3 heavy blows"; for armor "+9% ranged damage · 7 defense · weak to blades".
2. Show it as a small line under each select, updated on change. No hover tooltip: phones have none.
3. Time per swing = windup + active (0.1) + recover.
4. Weakness and strength: from `taken`, name styles at 1.05 or more and 0.95 or less.
5. Keep a two-handed weapon's effect on the shield clear: "no shield with this weapon".

## Watch out for

- This page is a plain script without a build step or React.
- In 2v2 there are four rows on a phone. Use one muted line each, wrapping, and check there is no sideways scrolling.
- These are the unrated numbers of the Fight Sim, not those of the RPG items. Don't link the two.

## Done when

- Every option of every select has a line, checked by looping over all keys in the console, and it fits at 375x812.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors.  Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
