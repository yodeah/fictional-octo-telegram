---
title: Give every blow poses that read in one frame
status: done
depends_on: [152, 199, 200]
priority: 107
tokens: 10k
tags: [done]
source: docs/arena-look-plan.md
---

**Pose review, 2026-12-25:** slashes are now [199](199-cuts-come-down.md), the guard is [200](200-guard-pose.md) and shots are [202](202-shots-kick.md). This issue covers thrusts, slams, hooks and the spin, plus loading the body.
On the review sheet a thrust shows almost the same picture through the whole hit, because contact already starts at .94 of the way. The [patch](../docs/arena-look/poses.diff) starts it at .8, pulls the arm further back first and holds the point at chest height.

**Goal:** pause at any moment of a blow and see what is happening: loading, hitting or spent.

## What happens now

`posture` in `sprites.js` blends windup, active and recover with `key(rest, back, forward)`. The windup eases out of the guard, and at contact a slash has swept past, so
the blade is often hidden behind the head or shield: see the third row of [fighters.jpg](../docs/arena-look/fighters.jpg), where gladius, greatsword and sword show no blade.

## What to do

1. For each attack shape (slash, thrust, slam, hook, arc, spin) set three key poses: a big windup reached in the first quarter of the windup and then held with a slow
   creep, a contact pose, and a follow-through that differs from the guard and is held for the first half of the recovery.
2. At the contact frame the weapon is in front of the body as the camera sees it and points at the target. If the blow ends on the far side, stop the picture earlier in the arc and let the trail finish it.
3. Load the body too: hips and shoulders turn back in the windup, the rear heel lifts and the front foot lands at contact.
4. Heavy weapons (maul, greatsword, axe, hammer, mace) hold windup and follow-through longer than light ones, within the timing `sim.js` already gives.

## Watch out for

- Drawing only. Attack times, reach and hits stay in `sim.js`; the identity tests must not change.
- `thrustReach` and `reachOf` already scale thrusts by distance. Keep that.
- Frame counts stay as they are, or the cache grows (issue 009).

## Done when

- As flat black silhouettes at 46 pixels per unit, windup, contact and follow-through of all melee weapons can be told apart in side, front and rear views.
- The blade or head is visible at contact in at least 14 of 16 facings.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no console errors.
Compare the same seed and moment before and after. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and
remove this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Commit `904fe4b`.

**Try:** open the Fight Sim, choose Sun & Tide and watch the tide lance thrust.

**Unchecked:** a real phone, the Catacombs, and the motion at full frame rate (judged from stills and stepped frames). Enemies on shared bodies have only 3 recovery frames, so their heavy and light recoveries look alike; more frames wait for issue 009.
