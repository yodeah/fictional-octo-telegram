---
title: Seat a crowd in curved stands
status: done
depends_on: [190]
priority: 95
tokens: 8k
tags: [done]
source: docs/arena-look-plan.md
---

**Goal:** the fight happens in an arena full of the dead, not on a plate in a lake.

## What happens now

`drawCrowd` stamps one ghost at the 18 places in `shadeSpots`, over open water.

## What to do

1. Three or four stone tiers curve around the far side of the ring. Each tier's wall hides the feet of the row above it. `stands` in
   [prototype.diff](../docs/arena-look/prototype.diff) shows the drawing; the target is in [arenas.jpg](../docs/arena-look/arenas.jpg).
2. Spectators are dark silhouettes in one color per row, paler with distance, with a thin rim of light: hoods, crests, bald heads, raised arms, gaps between them. No faces, no ink outline.
3. Paint the stone into the floor layer. Keep the people in two layers that bob out of step, so a phone draws two images, not twelve.
4. Keep `excitement`: they sway at rest, lean in at low life and jump with raised arms on a kill.
5. Per arena: worn marble and drowned shades in the temple, black iron and ember rims in the forge, pale marble and soft gold in the garden.
6. End the tiers cleanly at both sides, and remove the statues, columns, rocks and urns they cover from `surroundings`.

## Watch out for

- Catacomb rooms use the same themes and are underground: no stands and no crowd there.
- On a phone the stands fill the top third, behind names and bars. Keep them darker and quieter than the floor.
- Portrait has its own `apron` and `fadeEdges`; check the seam at the top.

## Done when

- All three arenas have stands at 375x812 and 1280x800, no feet or tier ends show, and the crowd costs no more than two images a frame.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `480a419`.

**Try:** open the Fight Sim, try each map and watch behind the ring at the first kill.

**Unchecked:** a real phone, draw time, the lean at low life, the Cinder Pit and a full Catacombs run. The crowd adds four cached images, about 12 MB, which issue 009 should count. The stands hide much of the far backdrop, which issues 193–195 should plan around.
