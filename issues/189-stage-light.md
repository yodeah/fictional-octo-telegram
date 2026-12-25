---
title: Light the ring as a stage
status: done
depends_on: [190]
priority: 94
tokens: 6k
tags: [done]
source: docs/arena-look-plan.md
---

**Goal:** the eye goes to the fighters first.

## What happens now

`floorLight` adds faint pools, `t.shade` darkens the edge a little, and the far shore is as sharp and saturated as the floor. Scenery uses the same black ink as the fighters.

## What to do

`atmosphere` and `sceneInk` in [prototype.diff](../docs/arena-look/prototype.diff) show all of this.

1. Haze over everything behind the ring, strongest at the horizon, in the arena's own color.
2. The middle of the floor is the brightest ground, falling off to a dark, cooler edge.
3. Scenery ink takes the arena's dark color and is thinner than the fighters'. Do the obstacles too, which the prototype missed.
4. Tone the gold rim down until it no longer outshines the fighters.
5. Halve the litter in `debris`, keep it at the edge, and vary it by arena.

## Watch out for

- The garden is a bright place: keep it sunny, and get the contrast from the edge.
- Floor warnings must stay as clear as they are now. Check a Catacombs boss.

## Done when

- In a small, blurred, gray screenshot of each arena the two fighters are the strongest shapes, at phone and desktop size.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `c66cfa8`.

**Try:** open the Fight Sim in all three arenas and squint; the fighters should stand out first.

The stage-light test was judged by eye, with a gray blurred view; there is no numeric measure. Floor warnings were checked on the
Gate Hound's Three-Head Fire in the temple, garden and forge gate rooms.

**Not checked:** a real phone or Safari, frame and paint time (the new light is painted once into the floor and crowd layers), a full
Catacombs run, and warnings other than Three-Head Fire.
