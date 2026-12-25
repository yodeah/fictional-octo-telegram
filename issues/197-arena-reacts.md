---
title: Let the arena react to the fight
status: open
depends_on: [191]
priority: 63
tokens: 8k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---

**Goal:** the place feels the fight.

## What to do

1. Feet: rings in shallow water, small cinder puffs, grass that bends and rises again.
2. Heavy blows and slams: a ring of dust, spray or embers by the ground they land on, and a short flare of the nearest brazier.
3. Dashes leave a short streak in the same material.
4. The crowd leans toward the side that is winning and gasps, still for a moment, at a critical blow.
5. One function tells which ground is at a point, painted from the same shapes as issue 191.

## Watch out for

- At most 24 live pieces, shared with the present particles. Halve them when issue 009's frame time average is high.
- Looks only: nothing here changes a bout.

## Done when

- With the fighters hidden, you can still follow where they step and where a heavy blow lands, and the effects never cover a fighter.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
