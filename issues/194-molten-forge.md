---
title: Rebuild the forge as a working foundry
status: open
depends_on: [188, 191, 192]
priority: 73
tokens: 12k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---

**Goal:** this arena has its own story: the workshop that arms the damned. See the table in the [arena look plan](../docs/arena-look-plan.md#arenas-plan).

## What to do

1. Landmark: a giant hammer behind the stands that rises slowly and falls every 12 to 15 seconds, with sparks and a tiny shake outside of blows.
2. Obstacles: the two hearths differ: one with bellows and tongs, one with an anvil block and a quench trough.
3. Light: low orange from the pit and the grates, with fighters' far sides in deep shadow.
4. Motion: heat shimmer over the pit, chains that sway after the hammer, sparks.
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
