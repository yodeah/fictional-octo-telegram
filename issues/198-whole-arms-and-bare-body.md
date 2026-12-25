---
title: Make the unarmored gladiator whole
status: open
depends_on: []
priority: 112
tokens: 3k
tags: [open-issue, ready]
source: docs/arena-look-plan.md
---
**Goal:** a gladiator without armor has one connected body, and no arm in the game has black holes.

See [poses.jpg](../docs/arena-look/poses.jpg) and the reference patch [poses.diff](../docs/arena-look/poses.diff) (it sits on top of `prototype.diff`; read it, don't apply it as it is).

## What happens now

Two separate faults in `idle/public/engine/sprites.js`:

- `drawLimb` fills the arm's contour and its three joint circles as one path. The contour can wind the opposite way to the circles, so they cancel and leave a hole with the ink showing. It affects every champion body, armored or not.
- With `appearance.bare`, the torso is one capsule from waist to chest. It has no shoulders, so from the front and back the arms hang in the air.

## What to do

1. In `drawLimb`, fill the contour and each circle separately. The outline stroke stays as it is.
2. Draw the bare torso from the same masses as the armored one (hips, waist, ribs, shoulders, neck), a little narrower for women and nonbinary gladiators as today. Share the list instead of copying it.
3. Add the chest and stomach lines the leather body has. Close the loincloth at the back, so nobody is bare from behind, and keep the chest band.
4. Check the preview on the new-gladiator screen, the portrait and the Crossing fight.

## Done when

- In 16 facings of guard, run, hurt, stagger and fallen, no arm shows a hole and both arms touch the torso, for all three genders.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
