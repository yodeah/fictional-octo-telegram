---
title: Stop a dead caster's bolt killing the winner
status: done
depends_on: []
priority: 55.0
tokens: 4k
tags: [done]
source: fighting-ideas.md
---
**Goal:** once a bout is decided, nothing still in the air can kill the winner.

## What happens now

`stepProjectiles` in `idle/public/engine/sim.js` keeps striking after `duel.winner` is set, and `strike` lets a dead attacker's projectile
through (`attacker.dead && !hit.projectile`). `FightView` and `main.js` keep stepping for the fall, so the winner can drop dead after VICTORY.
Measured at level 60 in seeded mirrors, 3 s after the end: Stormcaller's rod 5 of 40, reed wand 5 of 40, staff 2 of 40, bow 2 of 40,
longbow 1 of 40. Bleeds were fixed the same way before: `stepDots` clears them once `duel.winner !== null`.

## What to do

1. In `stepProjectiles`, skip the strike when `duel.winner !== null`. Let the shot fly on and end at a wall as it does now, so it
   doesn't vanish in mid-air.
2. Keep the 2v2 rule: while the bout is undecided, a dead shooter's arrow still hits.
3. Check the other late sources in the same pass and fix any that still hurt a winner: boss casts and pools (`stepWarnings`,
   `releaseCast`) and an action already in its active frames (`meleeContact`). `stepTraps` already goes idle.
4. Add a test: 60 seeded Stormcaller's rod mirrors and 60 bow mirrors, stepped 3 s past the end, have exactly one death each.

## Watch out for

- The result of a bout must not change, only what happens after it. `tests/sim-identity.test.ts` stops at the winner, so its HASH must stay the same.
- Watched raids and Gloam attacks replay from a seed; they stay identical for the same reason.

## Done when

- The new test passes, and the Fight Sim log never prints a second death after the bout is won.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch at least three bouts to the end in the Fight Sim (`fight.html`) and one hunt. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).

## Result

Fixed in `b8e26fa`: `stepProjectiles` (now in `engine/sim-actions.js`) strikes nothing once `duel.winner` is set, so the shot flies
on to the wall. The test is `idle/tests/after-the-bell.test.ts`; before the fix, mirrors of seven of the engine's kits could end
with a second death. The other late sources needed no change: by then every loser is dead, so casts and active blows only reach the
dead, and pools and traps go idle. A floor trap that fells the champion and creatures in the same strike is left as it was.
