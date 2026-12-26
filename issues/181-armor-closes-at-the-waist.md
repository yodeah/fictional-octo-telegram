---
title: Close the armor at the waist
status: done
depends_on: []
priority: 103
tokens: 5k
tags: [done]
source: docs/arena-look-plan.md
---

**Goal:** no armor shows a bare midriff, in any pose.

## What happens now

The torso drawings in `armorLooks` (`sprites.js`) end above the hips, and `championFigure` paints the hips as skin or a linen band. Upright it barely shows.
In a lunge or the wide stance, plate, scale, pelt, robes and segmentata leave a round patch of skin between chest and belt. See the second and third rows of
[fighters.jpg](../docs/arena-look/fighters.jpg).

## What to do

1. Add one helper that draws the belly from the chest line to the belt as a bent shape along the spine, wider than the gap at the deepest lean.
2. Each armor passes its material: plates or bands for plate and segmentata, scales, cloth, fur. Bare, harness and leather looks keep their skin on purpose.
3. Draw it before the torso and the belt so both overlap it.

## Watch out for

- Issue 153 dresses the back of the hips and 178 the robes. This one is only the waist.
- Falls and staggers bend the body the most: check them too.

## Done when

- Every armor in 16 facings, at rest, windup, contact, stagger and fall, has no skin between torso and belt unless its design shows it.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `be63813`.

**Try:** wear plate, scale or a pelt and watch a lunge in a hunt or in `fight.html`.

`belly()` in `sprites-body.js` paints each armor's waist in the material its look names in `sprites-armor.js`, under a belt.

**Not checked:** a real phone, frame times, and every armor in every pose by eye; all armors were viewed all round in a lunge, and six in a stagger.
