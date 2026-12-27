---
title: Planted-foot pivots
status: open
depends_on: [226]
priority: 83
tokens: 10k
tags: [open-issue, blocked]
source: fighting-ideas.md
---
**Goal:** a running fighter plants a foot and pivots when they change direction sharply, instead of snapping round.

## What happens now

`animation(duel, f)` in `render.js` picks the `run` frame from `f.gait > .18`, the travel direction relative to the facing (16 sectors) and `f.stride`. When `vx, vy` flips, the
sector jumps in one frame and the legs swap. The sim turns bodies freely, so this is only a matter of drawing.

## What to do

1. Measure first: over 20 seeded bouts, count how often the travel direction turns more than 100° within 0.15 s while `gait > .18`. Put the number in this issue. Below one a bout, stop and mark the issue on-hold with
   the figure.
2. Keep each fighter's smoothed travel direction in a `Map` in `render.js` (cleared in `reset`). On a sharp turn, start a 0.16 s pivot.
3. Add a `pivot` animation in `sprites.js`: `frames.pivot = 4`, with `shape` `left` or `right`. The outside foot is planted, the hips drop (`p.crouch`), the chest leads the turn and the weapon arm trails.
4. After the pivot, enter `run` at the stride where that foot lifts, so the feet don't slide.
5. A small puff of dust at the planted foot.

## Watch out for

- Attacks, dashes, hurt and stun come first in `animation` and must cut the pivot off.
- Shooters strafe a lot: a change of strafe direction is a pivot only above the threshold.
- The Catacombs door walk sets `facing` and `vx` by hand and must not trigger it.

## Done when

- At 0.5× in the Fight Sim, direction changes show a planted foot and no leg swap, with no added delay in the fight.
- Show the same turn before and after at both sizes. If the measurement puts this issue on hold, record
  the count and show the original turn. The recovery work can then proceed.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).
