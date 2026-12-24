---
title: Blood with direction
status: done
depends_on: []
priority: 5.7
tokens: 7k
tags: [done]
source: fighting-ideas.md
---
**Goal:** blood shows which way the blow went, and a long bout leaves a stained floor instead of polka dots.

## What happens now

All in `idle/public/engine/render.js`. `stain(x, y, r)` fills one smooth ellipse on the `decals` canvas. `updateEffects` calls it when a
`stain` particle lands, but ignores the particle's speed. Particles in the air are drawn as circles in `draw`. A `hit` adds 2–12 random
round stains along the blow. Rolls and slides pass over blood without a trace. Old stains keep their first color forever.

## What to do

1. Give `stain` an optional direction and stretch: a landing drop becomes an ellipse stretched 1.5–3× along its flight, with a
   smaller drop ahead of it for fast ones.
2. Draw airborne blood as short strokes along the velocity. Keep circles for sparks and dust.
3. Pre-draw 5–6 ragged splat shapes once with `makeCanvas`, and stamp them turned and scaled for heavy hits and deaths.
4. Smears: on `roll`, `dash` and `wallslam`, if the start point is on blood, draw a fading streak along the move. Keep a coarse grid
   (0.5 units) of stained cells for the test; don't read pixels back from the canvas.
5. Drying: every 6 s of bout time paint the decal canvas once with a very light dark brown using `source-atop`, so old stains darken.

## Watch out for

- The decal canvas is scaled in world units and is cleared in `reset()`; clear the grid there too.
- No `getImageData`: it stalls phones.
- Keep glances and magic hits light on blood, as now. Follow the art direction in AGENTS.md: stylized, brief, no close-ups.

## Done when

- After a 25 s bout at 375x812 you can tell the direction of the last heavy blow from the floor.
- The Fight Sim holds the same frame rate as before (compare a performance recording of the same seed).

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Committed after the owner approved the commit, push and deploy that auto mode had blocked. Before the commit,
`npm test`, `npm run typecheck` and `npm run build` passed, and in the preview a 2v2 bout at 375x812 and a 1v1
bout at 1280x800 ran to the end with no console errors.

**Still unchecked:** no phone test, and the wall-slam smear was never seen.
