---
title: Bodies that lie on the sand
status: done
depends_on: []
priority: 6.7
tokens: 6k
tags: [done]
source: fighting-ideas.md
---
**Goal:** a fallen fighter lies on the sand: shadow and blood under the body, weapon flat beside it.

## What happens now

- `footing(f, duel)` in `render.js` draws a 0.62-unit oval at the feet and returns early for the dead, so the shadow stays at the feet.
- On `death`, `onEvent` pushes one pool at 0.8 units along the blow that grows to at most 1.25 units. The torso lands farther out.
- The dead pose is `posture` → `anim === 'dead'` in `sprites.js` (`p.fall`, `p.pitch` to -0.2). The hand still aims the weapon, so a
  long weapon can point up out of the body.
- `fallen` holds the direction and age of the fall (0.6 s for a fighter, 1.8 s for a boss).

## What to do

1. In `footing`, for a fighter in `fallen`, ease the oval from the feet to the middle of the body along the fall
   (about 1.1 units) and stretch it to roughly 1.6 × 0.6 units along that direction. Rotate it in floor space, then apply `K`.
2. Put the pool under the torso: same direction, about 1.2 units out. Start it once the body is down (`fall.age > .5`), not at the blow.
3. In the dead pose, blend the weapon's aim to the floor plane as `p.fall` goes to 1 and drop the hand to floor height,
   for every weapon and for bows. Do it in `rig`, where `p.fall` is applied, so shields and second weapons follow.
4. Look at all 16 facings in `tools/sprites.html?rows=dead&unit=100` with a spear, greatsword, bow, staff and tower shield.

## Watch out for

- Creatures use their own drawings in `monsters.js`. Give them the shadow change, not the weapon change.
- `pools` writes to the decal canvas and can't be undone, so delay it instead of moving it.
- Bodies must not cover a winner standing over them: draw order is by `y`; leave it.

## Done when

- In five Fight Sim deaths with different weapons, no weapon stands upright and shadow and blood lie under the torso.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `9dcd2c9`, deployed to Pages; the live `/idle/` page serves the same build.

**Try:** `npm run build && npm run preview` in `idle/`, open the Fight Sim, press **Begin duel** and look at the loser.

A fighter's shadow slides 1.1 units along the fall and stretches to 1.6 by 0.6, the pool opens 1.2 units out once the
body is down, and the weapon hand drops to the floor with the weapon flat. Shields lie down too. Creatures fold where
they stand, so their shadow and pool move only .3 units, with a shorter, wider oval (1.2 by 0.8).

**Checked:** tests, typecheck and build; dead frames on the sheet; Fight Sim deaths with seven weapons, a pack bout and
two watched hunt kills at desktop and phone size. The preview browser refuses to register `sw.js`, which this change
does not touch.

**Left unchecked:** a Catacombs boss's slow fall, a catacomb run inside the app, and a real phone.
