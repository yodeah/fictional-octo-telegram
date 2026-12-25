---
title: Rebuild the temple as a flooded ruin
status: open
depends_on: [188, 191, 192]
priority: 74
tokens: 12k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---

**Goal:** this arena has its own story: a sanctuary the river has almost taken. See the table in the [arena look plan](../docs/arena-look-plan.md#arenas-plan).

## What to do

1. Landmark: a colossal statue behind the stands, leaning, water to the chest, one open hand above the surface.
2. Obstacles: replace the four identical cubes with fallen column drums and a sarcophagus, two and two, turned differently.
3. Light: two cold shafts through a broken roof that fall on the floor as soft patches.
4. Motion: slow ripples, drips with rings, a few floating candles.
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
