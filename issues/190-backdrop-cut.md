---
title: Remove the hard line behind the garden and forge
status: in-progress
depends_on: []
priority: 98
tokens: 1k
tags: [open-issue, in-progress]
source: docs/arena-look-plan.md
---

**Goal:** no straight cut across the far water.

## What happens now

`ridge` in `render.js` closes its shape at `base + 1`. The front hill (`base` -5.5) is one solid color in the garden (`#3c6250`) and the forge (`#1a0807`), so it ends in a straight
line across the whole picture at y = -4.5. In the temple the same hill fades out (`shore`), which hides it.

## What to do

Give the front ridge of `gardenBackdrop` and `forgeBackdrop` a gradient that reaches zero alpha at the bottom, as `cavern` does. Check the other ridges and the edge of the mist for the same fault.

## Done when

- No horizontal line shows left or right of the ring in any of the three arenas, at phone and desktop size.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
