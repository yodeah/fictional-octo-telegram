---
title: Make the pause on a hit feel like force
status: open
depends_on: [80, 229]
priority: 84.5
tokens: 6k
tags: [open-issue, blocked]
source: fighting-ideas.md
---

**Goal:** when a blow lands, you feel the weapon bite: the struck fighter trembles, the weapon sinks in a little, and heavier blows hold longer.

## What happens now

`hitStop` in `idle/src/fight/hitStop.ts` holds the picture 0.02 s for a hit (about 1 frame), 0.055 s for a critical (3), 0.08 s for a heavy blow (5) and 0.14 s for the
last death (8). While it holds, `Render.draw` gets `dt = 0`, so the whole picture is frozen. An ordinary hit is too short to see.

Smash Bros. freezes both fighters equally, longer for more damage and up to a cap. Both shake, the shaking fades over the freeze, and the attacker keeps creeping
forward ([Sakurai's column](https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/)).

## What to do

1. Try 0.04 s for an ordinary melee hit, 0.085 s for a critical and 0.13 s for a heavy blow. These are guesses: tune them by eye at normal speed.
   Shots and glances stay at 0.02 s, and the killing blow stays the longest.
2. Tell the renderer how far through the hold it is, without moving bout time. Only the two fighters in the blow may move.
3. The struck fighter shakes along the direction of the blow. It starts at about 0.05 units for a heavy blow, less for lighter ones, and fades to nothing by the end of the hold.
4. The attacker's weapon keeps sinking in a little, then the swing goes on from there without a jump.
5. Use the shared rules from [229](229-fight-sim-shares-hit-pauses.md), so the Fight Sim, watched bouts and the live hunt match.

## Watch out for

- Drawing only: `sim.js` and bout results stay as they are.
- The live hunt may trail the save by at most 0.15 s (`MOST_BEHIND`), and a kill may never be late. Longer holds will be skipped more often there; check that it still looks steady.
- Packs keep no pause on ordinary hits. Watch 2v2 for stutter when blows land close together.
- Feet stay planted while the body shakes. With reduced motion there is no shake.
- The shake must not add to the hurt pose or the recoil from [080](080-hit-reactions-by-weapon.md) so far that the body leaves the weapon.
- No new baked frames: move the picture that is already there.

## Done when

- At normal speed you can tell a light hit, a critical and a heavy blow apart by the pause alone, and no bout looks like it stutters.
- Show the first, middle and last frame of the hold before and after, for the first spear hit and the 71-damage maul critical in Sun & Tide seed 36
  (maul against spear in both slots), at 1280 × 800 and 375 × 812.
- The pause numbers in [mechanics.md](../docs/mechanics.md) match the code.

Remove this idea's row from [fighting-ideas.md](../fighting-ideas.md) in the same commit.
