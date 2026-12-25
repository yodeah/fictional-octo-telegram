---
title: Hold weapons up in guard
status: open
depends_on: [152]
priority: 109
tokens: 5k
tags: [open-issue, blocked]
source: docs/arena-look-plan.md
---
**Goal:** a fighter standing still looks dangerous. Guard is the pose players see most.

See [poses.jpg](../docs/arena-look/poses.jpg) and the reference patch [poses.diff](../docs/arena-look/poses.diff) (it sits on top of `prototype.diff`; read it, don't apply it as it is).

## What happens now

One-handed blades rest at `pitch` .42, which on screen points down across the thigh. In the wide stance the free hand sits next to the head and looks like an ear.
A raised blade can also turn its thin edge to the camera and shrink to a stick, as in the "tried" picture.

## What to do

1. Blades point at the opponent's face, hand at chest height in front of the body. Axe, mace and hammer rest higher, ready to fall. Long weapons aim at the chest instead of the floor.
2. The free hand comes out in front of the chest, open, and swings back for balance in a lunge. Two-handers keep both hands on the grip.
3. Where a blade in guard would show its edge, turn `j.side` so the flat faces the camera. Ease it back before contact.
4. Give each family a small idle habit within the frames that exist: the tip circles, the shoulders roll, the weight shifts.

## Done when

- In guard, the weapon is visible in at least 14 of 16 facings and no hand overlaps the head from the side or front.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).
