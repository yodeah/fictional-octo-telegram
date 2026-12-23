---
title: Impacts that show the wound
status: done
depends_on: []
priority: 6.7
tokens: 6k
tags: [done]
source: fighting-ideas.md
---
**Goal:** the mark at the point of impact shows what kind of blow landed: a cut, a point or a crush.

## What happens now

In `idle/public/engine/render.js` `onEvent`, every `hit` pushes the same two things at the torso (z 1.15–1.2): a white ring
that grows to 0.85 or 1.4 units, and a round `burstArt` star of size 1.3 or 2.1. They cover the wound for 0.17–0.2 s, and a
rapier looks like a maul. The `impacts` drawing code already has two shaped kinds, `shield` and `cross`, to copy from.

## What to do

1. Add a helper `blowKind(e, duel)` in `render.js`. The attacker's action is still set when the event arrives, so read
   `duel.fighters[e.by].action` (`shape`, `weapon`, `alt`, `kind`):
   - `point`: shape `thrust`, clip `disengage`, and any arrow, bolt or thrown weapon.
   - `blunt`: `e.kick`, `kind === 'bash'`, and mace, maul, hammer, flail, sling and staff blows.
   - `cut`: every other melee blow. `magic`: `e.style === 'magic'`, which keeps today's ring and star.
2. Draw them as new `impacts` kinds: `cut` a thin tapered slash across the body, turned by `e.dirX/dirY`; `point` a small
   bright dot with a short streak along the blow; `blunt` a low dust burst at the feet (use `spray` with sand colors) and a short flat flash.
3. Drop the white ring for cut, point and blunt. Criticals and heavy blows scale the new mark instead (about 1.4×).
4. Keep the blood, damage number and `jolt` lines as they are.

## Watch out for

- Projectiles outlive the shooter's action. For `e.style === 'ranged'` don't read the action; use the fighter's weapon.
- Glances should draw a smaller, greyer mark.
- Don't add fields to sim events: `tests/sim-identity.test.ts` hashes every event of 100 bouts.
- Export or place `blowKind` so issues 080 and 075 can reuse it.

## Done when

- Side by side at 375x812, a spear, a falx and a maul leave three clearly different marks, and the wound stays visible.
- Packs in the Catacombs still read (many hits at once).

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `0e1d0ab`, deployed; the live `/idle/` page serves the new build.

**Try:** `npm run build && npm run preview` in `idle/`, open the **Fight Sim**, give fighters a Spear, a Falx and a War maul,
and watch the hits.

`blowKind(e, duel)` is in `render.js` and on `HadesRender`, for issues 080 and 075. Two calls the issue didn't spell out:
a maul's Haft jab marks as blunt although it is a thrust (the hammer's Spike stays a point), and boss melee casts
(leap, chain) mark as blunt. A spear's Shaft sweep and a trident's Leg sweep mark as cuts, as "every other melee blow".

Checked: tests, typecheck, build; Fight Sim bouts to the end and a pack at 375x812 and 1280x800; a watched hunt at
both sizes. The side-by-side of spear, falx and maul was staged with magnified crops in the preview.

**Left unchecked:** a real phone, and the Catacombs tab itself (packs were watched in `fight.html?preset=pack`). The only
console error was the preview pane refusing to register the service worker, which this change doesn't touch.
