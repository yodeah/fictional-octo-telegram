---
title: The anvil opens on the metal you last forged
status: open
depends_on: []
priority: 10.0
tokens: 2k
tags: [open-issue, ready]
source: tasks.md
---
**Goal:** a smith doesn't pick the metal and pattern again for every order.

## What happens now

`Forge()` in `idle/src/ui/Forge.tsx` starts with `useState(1)` and `useState('sword')`. At Smithing rank 8 the form opened on
Bronze. After choosing Lantern-gold, looking at the Mining station and coming back, it was on Bronze again. Checking the ore
between orders is the normal loop, so each order costs two extra menu picks, and a hasty tap forges Bronze.

## What to do

1. Open on the last order's metal and pattern. Keep them in the save as one small optional field, set in the same action that
   queues the order.
2. With nothing remembered, choose the best metal the shade can both forge and afford for one piece. Failing that, the best
   metal its rank allows.
3. Pick a pattern that suits the shade: the type of the weapon in hand if there is a recipe for it, otherwise the sword.

## Watch out for

- The first lessons need Bronze: the tour and A patch for the hull ask for a bronze sword and buckler. A rank 1 smith only has
  Bronze, but an older shade doing that quest should still get a hint.
- `recipes(shade, metal)` changes with the metal. A remembered pattern that isn't in the list falls back as it does today.
- Don't change the choice while the form is open, such as when mined scrap arrives and another metal becomes affordable.
- Older saves have no field, and a remembered metal above the rank must not appear.

## Done when

- Forge a Lantern-gold piece, visit Mining, reload and come back: the form shows Lantern-gold and the same pattern.
- A new smith sees Bronze and the tour still works.
- Tests cover the default with and without a remembered order.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Queue an order in a high metal, leave the station and return. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove this
idea's row from [ideas.md](../ideas.md).
