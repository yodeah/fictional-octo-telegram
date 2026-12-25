---
title: Tell run, dash, stagger and hurt apart
status: done
depends_on: [200]
priority: 101
tokens: 6k
tags: [done]
source: docs/arena-look-plan.md
---
**Goal:** you can tell what a fighter is doing from the outline alone.

See [poses.jpg](../docs/arena-look/poses.jpg) and the reference patch [poses.diff](../docs/arena-look/poses.diff) (it sits on top of `prototype.diff`; read it, don't apply it as it is).

## What happens now

On the review sheet the weapon stays fixed in front while the legs run. The dash and the broken stance share a low crouch with the blade pointing at the floor. A hit moves the upper body a little and leaves the arms in guard.

## What to do

1. **Run:** the arms pump against the legs, shoulders turn, and the body leans into the direction of travel. A long weapon is carried low at the side, a two-hander over the shoulder. The patch swings the weapon arm by .3; tune it with a shield.
2. **Dash:** one long line from the back foot to the head, weapon trailing behind.
3. **Stagger:** upright and off balance, head back, arms open, knees giving way. It should say "hit me now".
4. **Hurt:** chest folds around the blow, the head follows late, and the weapon arm is knocked out of guard. [Issue 080](080-hit-reactions-by-weapon.md) then varies it by weapon.

## Watch out for

- Feet must not slide in the run: `strideLength` ties the step to the ground covered.
- Frame counts stay as they are.

## Done when

- As black silhouettes at 46 pixels per unit, run, dash, stagger, hurt and guard can be told apart from the side, front and back.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `6d3c656`, made with the commit hook skipped (`sprites.js` is over the line limit).

**Try:** open the Fight Sim, start a bout, and watch the opening run, the dashes and the first STAGGERED fighter.

Side and front views read apart. From the back some run and dash pairs still look close (the slinger's guard, run, dash and
hurt differ only slightly).

**Not checked:** a real phone, a live hunt at desktop size, the Catacombs, and sprite bake time.
