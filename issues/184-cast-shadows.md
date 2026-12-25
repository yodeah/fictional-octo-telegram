---
title: Throw real shadows across the floor
status: in-progress
depends_on: []
priority: 90
tokens: 4k
tags: [open-issue, in-progress]
source: docs/arena-look-plan.md
---

**Goal:** fighters and creatures stand on the ground instead of floating over it.

## What happens now

`footing` in `render.js` draws one oval under every fighter.

## What to do

1. Keep a smaller, softer oval for contact. Add the fighter's own silhouette, laid over the floor away from the light. `castShadow` in
   [prototype.diff](../docs/arena-look/prototype.diff) does it with a quarter-size dark copy of each sprite in a `WeakMap`.
2. Give each theme a direction, length and strength. Issue 079 later takes its light from the same table.
3. Draw all shadows before all fighters, so a shadow never lies on a body.
4. A leaping or falling body moves its shadow with it. Creatures climbing out have none until they stand.

## Watch out for

- The shadow must never look like a floor warning: keep it dark, soft and without an outline.
- Drop the copy when its sprite leaves the cache. A `WeakMap` does that.

## Done when

- Fighters look planted in all three arenas at phone size, in a run, a lunge, a leap and a fall, and draw time grows by less than 10%.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
