---
title: Stand fighters up again in guard
status: open
depends_on: []
priority: 115
tokens: 10k
tags: [open-issue, ready]
source: docs/arena-look-plan.md
---
**Goal:** a fighter in guard looks like a strong, balanced person: head on top of the shoulders, one connected torso, back upright or slightly forward.

Reported by the user on 2026-12-25 with a screenshot: "this looks horrible".

## What happens now

A regression from the pose work in [152](152-wide-stance.md), [199](199-cuts-come-down.md) and [200](200-guard-pose.md). Open
`fight.html?seed=3` and look at the two blue Sagittarii before the duel starts. At commit `38a989b` they stand upright. Now:

- The far shoulder rises behind the head as a round hump, higher than the face.
- The head hangs in front of the chest at shoulder height, with no neck joining it to the body.
- Chest, shoulders and upper arm read as separate lumps, and the back looks folded forward.
- The cape and stowed weapons stand off the back as a stiff slab.

Likely places in `idle/public/engine/sprites.js`: `splitStance` (shoulder turn of .50 and its depth, head pushed forward and down) and
`takeGuard` (extra crouch and lean). These suited Varro, whose shield and helmet hide the shoulders. Confirm it before changing numbers.

## What to do

1. Find which numbers cause it, comparing `38a989b`, `3e87fca`, `11b8ca3` and today on the same seed.
2. Raise the chest and head, reduce the lean and the shoulder turn, and seat the head over the shoulders with a visible neck. Keep the wide feet, bent knees and raised weapons.
3. Hang the cape and stowed weapons from the shoulders.
4. Look at the same faults in walking, windup, contact, recovery, block and hurt.

## Done when

- In 16 facings of guard and walk, for Varro, Sagittarius and the shared body used by shades and enemies, in light, heavy and robe armor, with one-handed, two-handed and long weapons: the head is above both shoulders, a neck or collar joins it to the torso, and no shoulder covers the face.
- `fight.html?seed=3` looks at least as good as at `38a989b`, next to it at the same size.
- The results of 199 and 200 still hold: blade above the shoulder at the end of the windup, below the chest at the end of the hit, weapon visible in guard in at least 14 of 16 facings.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Drawing only: `sim.js` and bout results stay as they are. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md).
