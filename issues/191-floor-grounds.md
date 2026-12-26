---
title: Give each arena its own ground
status: in-progress
depends_on: [189]
priority: 89
tokens: 10k
tags: [open-issue, in-progress]
source: docs/arena-look-plan.md
---

**Goal:** you can name the arena from the floor alone.

## What happens now

`paving` lays the same diagonal slabs everywhere and only changes the color.

## What to do

`material` in [prototype.diff](../docs/arena-look/prototype.diff) is a first version.

1. Two or three large, irregular areas of a second ground per arena, kept off the center: shallow water over sunken flags in the temple, iron grates with a glow beneath and cinder drifts in the forge, turf and clover in the garden.
2. Vary the slabs: three sizes, some sunk or shattered, wear that drifts across the floor instead of per slab, joints close to the stone's own tone.
3. A worn path where fighters have circled for centuries, and one large empty area to rest the eye.
4. Edges between the grounds overlap: grass over stone, water darkening the slab beside it, cinders in the joints.

## Watch out for

- Looks only: no slowing, no damage. Water and glow must not look like the real `pit` and `pool` obstacles or a floor warning.
- Blood must still show on each ground.
- Catacomb rooms use `refloor` and `scatter` on top: check three rooms of each theme.

## Done when

- In gray, the three floors have clearly different patterns, and fighters stay readable on every ground.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
