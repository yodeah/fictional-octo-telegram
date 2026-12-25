---
title: Give each arena its own edge
status: open
depends_on: [189]
priority: 75
tokens: 9k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---

**Goal:** the rim tells you where you are.

## What happens now

`platformRim` draws the same gold key pattern, lip and jewels on all three arenas, and `platformWall` the same niches.

## What to do

1. Temple: pale marble, cracked and missing in two places where water spills over; a few key tiles survive.
2. Forge: riveted iron plates with a gutter of slow slag behind them.
3. Garden: a low clipped hedge with roses between short marble posts.
4. Same line, same width: the edge of the fighting area stays exactly where it is and is easy to see all the way round.
5. The wall below follows: waterfalls, chimneys and vents, ivy.

## Watch out for

- Wall slams happen here. The edge must look solid where fighters stop.
- Boss rooms draw a gate over the rim (`paintGate`).

## Done when

- The three rims differ in shape, not only color, and the limit of the arena is still clear at phone size.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
