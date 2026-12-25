---
title: Make cuts come down across the opponent
status: open
depends_on: [152]
priority: 110
tokens: 6k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---
**Goal:** a slash looks like a cut that would hurt: up over the weapon shoulder, down across the opponent, ending low.

See [poses.jpg](../docs/arena-look/poses.jpg) and the reference patch [poses.diff](../docs/arena-look/poses.diff) (it sits on top of `prototype.diff`; read it, don't apply it as it is).

## What happens now

In `posture`, the `arc` shape sweeps almost flat: `yaw` from 2.3 to −1.95 with the hand at one height. Seen from the side, that becomes a scoop from the knee up to a blade standing behind the head.
All nine slashing weapons share it.

## What to do

1. Start from the numbers in the patch: `yaw` 1.75 → −1.0, `pitch` 1.5 → −.75, `high` 1.72 → .84, with a deeper lean and lunge.
2. Fix what the patch left open. Its average blade area at contact is the same as today (sword 959 pixels against 943), but the worst of 16 facings is worse (344 against 551).
   Adjust the contact pose or turn the flat of the blade toward the camera in those facings.
3. Give the families their own cut: light blades (gladius, sica) short and quick from the shoulder, axe and mace steeper with the body dropping in, two-handers (greatsword, glaive, falx) wide from behind the back.
4. Move the weapon trail in `render.js` to the new path.

## Watch out for

- Drawing only. Reach, hit times and the hit area stay in `sim.js`. The blade must still cross the opponent's body on the frame of the hit.
- `hook` is the backhand partner of `arc`. Look at the two one after the other.

## Done when

- From the side, front and back, the blade is above the shoulder at the end of the windup and below the chest at the end of the hit, for all nine weapons.
- The smallest blade area at contact over 16 facings is at least today's for each weapon.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
