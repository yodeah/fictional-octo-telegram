---
title: Hit reactions by weapon
status: open
depends_on: [260]
priority: 85
tokens: 8k
tags: [open-issue, blocked]
source: fighting-ideas.md
---
**Goal:** a struck fighter reacts to the kind of blow: folds over a thrust, rocks from a crush, turns with a cut.

## What happens now

`onEvent` in `render.js` stores a reaction of 1–16: eight directions, plus 8 for heavy blows and kicks. `posture` in `sprites.js` (`anim === 'hurt'`)
turns that into lean, side and yaw. The weapon doesn't matter, so an arrow and a mace give the same flinch. The pose lasts 0.16 s over 6 frames.

## What to do

1. Reuse `blowKind` from `render-blows.js` and store the kind with the direction in `render-effects.js`.
2. Pass the kind with the direction, as `${sector}${kind[0]}` or a number offset, through `reactions` → `animation` → `posture`.
3. Poses, on top of today's direction math: `point` folds at the waist (more lean and crouch, hands drop); `blunt` rocks the head (`p.loll`) and drives the body
   back a step; `cut` turns the shoulders (`p.yaw`) with the blow. Heavy keeps its 1.3× force.
4. Hold the pose a little longer for heavy blows (0.22 s), so it can be seen.
5. Apply the reaction during an ongoing attack or stagger too. In 80 seeded duels, 701 of 1,391 nonfatal
   melee hits landed while the defender had an action. Use the recoil in `render-fighters.js` to carry
   the impulse into the existing pose. Avoid doubling the bend when a hurt pose also plays. Preserve
   the attack and its timing. Move the struck part first, then the torso and feet along the blow.

## Watch out for

- Every kind multiplies the possible `hurt` frames by three. Quantize point and blunt to 4 directions to keep the cache small.
- `trapWound` also sets a reaction with `direction: 1`; it must still work.
- Presentation only: `sim.js` stays as it is.

## Done when

- At 0.5× speed in the Fight Sim, a spear, a mace and an axe give three reactions you can name without seeing the weapon.
- Show matched images for the first spear hit and the 71-damage maul critical in Sun & Tide seed 36,
  with maul and spear in both slots for their respective fighters. Both defenders are mid-attack.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).
