---
title: Profile and speed up 2v2 bouts on phones
status: open
depends_on: []
priority: 4.0
tokens: 10k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** long 2v2 and Catacombs fights stay smooth on a phone and use much less memory.

## What happens now

The sprite cache in `idle/public/engine/sprites.js` counts frames, not size: `LIMIT = 1400`. Measured in the preview at 375x812 with a pixel ratio of 2: a baked fighter frame is about 100,000 pixels, **0.42 MB**, so a full cache is about **590 MB**. Phones
drop canvases or reload the page well before that. Baking costs 0.4 ms at the median on this Mac, 0.9–3.6 ms at the 95th percentile; a phone is several times slower, and four fighters at the opening bell bake at the same time.
`warm()` bakes ahead, but only for creatures.

## What to do

1. Measure first, with a fixed seed: a 2v2 and a Catacombs hoard room at 375x812 with 4× CPU throttling. Record the worst frame, frames over 25 ms, `HadesSprites.stats()` and the cache size in MB. Put the numbers in this issue.
2. Limit the cache by pixels: keep a running sum of `width × height`, drop the oldest until it is under a budget. Start with 40 million pixels (160 MB), or 24 million when `navigator.deviceMemory` is 4 or less or missing on a phone. Report it in `stats()`.
3. Trim: check how much of a frame's canvas is empty border. `bake` returns a fixed box; cropping to the drawn area may halve the size.
4. Warm the fighters: extend `warm()` to take fighter specs and bake idle, the facing-the-rival run frames and the weapon's windup and contact for 4 facings. Run it while the bout loads and in the pause before the bell, 6 ms a frame.
5. Ambient effects (`drawMotes`, `drawPetals`, `drawMist`, `drawShafts`, crowd): keep a moving average of the frame time, and halve their counts above 20 ms, drop them above 30 ms. Never drop floor warnings or blood.
6. Measure again with the same seeds.

## Watch out for

- Too small a budget re-bakes the same frames over and over. Watch `baked` against `cached` in `stats()`.
- `setResolution` clears the cache: reset the sum too.
- The pictures must stay the same: compare screenshots of the same frame before and after.

## Done when

- The cache stays under its budget in a 3-minute Catacombs run, and frames over 25 ms fall by at least half in both test scenes. Both tables are in this issue.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Try it on a real phone if one is at hand, and say if not. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
