---
title: Make cuts come down across the opponent
status: done
depends_on: [152]
priority: 110
tokens: 6k
tags: [done]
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

## Result

Commit `11b8ca3`, pushed and live on `/idle/`.

- `sprites.js`: the nine slashing weapons (and their `hook` backhands) have cut paths per family (`cuts`, `backCut`):
  light (gladius, sica), one-handed (sword, khopesh), chopping (axe, mace) and two-handed (greatsword, glaive, falx).
  The follow-through holds before the guard gathers, and the flat of the blade rolls toward the viewer.
- `render.js`: the trail is drawn over the blade's own path (`HadesSprites.cutPath`, `drawCutTrail`).
- Flail, thrusting weapons and staff or spear sweeps are unchanged, as is `sim.js`.

Blade above the shoulder at the end of the windup and below the chest at the end of the hit: yes for all nine.
Smallest visible weapon area at contact over 16 facings, at 80 px per unit, grip left out, before to after:
sword 962 to 1295, gladius 457 to 511, sica 183 to 321, khopesh 1649 to 2119, axe 1215 to 1714,
mace 1658 to 2164, greatsword 2682 to 2885, glaive 1991 to 2038, falx 1192 to 1297.

**Try:** `npm run build && npm run preview` in `idle/`, then watch a Fight Sim bout or a hunt with a sword, axe or
greatsword.

**Checked:** `npm test` (318), `npm run typecheck`, `npm run build`; pose sheets and frames stepped from real bouts;
in the preview a Fight Sim bout to its end at 375x812 and another at 1280x800, a new gladiator and a hunt. The only
console error was the service worker fetch failing in the browser pane.

**Left unchecked:** a real phone, the Catacombs, and motion watched at full frame rate (judged from stills and stepped
frames). Seen from behind, the low follow-through is partly hidden by the body, and from some front angles by the shield.
