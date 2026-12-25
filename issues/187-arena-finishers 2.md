---
title: Let the arena take the fallen
status: open
depends_on: [186, 193, 194, 195]
priority: 65
tokens: 8k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---

**Goal:** where you die matters: the pit, the water and the grass each end a fight their own way.

## What to do

1. The Quenching: a body thrown into or beside the forge pit slides in; one flare, then smoke.
2. Still Water: a body that falls in the temple's shallows sends out rings that carry the blood.
3. Laid to Rest: in the garden, petals drift down and the grass bends around the body.
4. Use the choice and staging of issue 186. These play only when the body really lands there; never move it to make one happen.

## Done when

- Each can be forced in the Fight Sim, reads at phone size and stays within the gore rules in AGENTS.md.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
