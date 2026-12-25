---
title: Rebuild the garden as a borrowed paradise
status: open
depends_on: [188, 191, 192]
priority: 72
tokens: 12k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---

**Goal:** this arena has its own story: a paradise the dead may visit and never keep. See the table in the [arena look plan](../docs/arena-look-plan.md#arenas-plan).

## What to do

1. Landmark: an old olive tree with gold leaves behind the stands, its crown reaching into the picture.
2. Obstacles: broken columns with ivy at two heights, a marble bench and a dry fountain in place of repeated stumps.
3. Light: late sun from one side, long soft shadows, one cloud shadow that crosses the floor now and then.
4. Motion: grass that leans with the wind in waves, petals, a bird that leaves when a blow lands.
5. Remove the shared statues, columns, rocks and urns of `surroundings` that no longer fit.

## Watch out for

- Obstacle art may change; position, size and collision in `data.js` may not. Tall art fades when a fighter stands behind it, as now.
- Catacomb rooms use this theme without the stands and landmark.
- Static art goes into the floor layer. Moving parts: at most three extra images a frame.
- With `prefers-reduced-motion`, ambient motion stops.

## Done when

- A gray screenshot can't be confused with the other two arenas, the fighters are still the strongest shapes, and draw time at phone size grows by less than 15%.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
