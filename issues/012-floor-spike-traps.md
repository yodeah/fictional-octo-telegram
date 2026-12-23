---
title: Floor spike traps
status: open
depends_on: [10]
priority: 2.7
tokens: 15k
tags: [open-issue, blocked]
source: ideas.md
---
**Goal:** floor spikes in some arenas that a fighter can be knocked into.

## What happens now

Issue 089 built the trap system for the Catacombs: `placeTrap`, `springTrap`, `knockedIn` and `stepTraps` in `sim.js`, drawings in `trapFloor` and `trapAbove` in `render.js`. The `spike` plate there has the trigger `step`: it goes off under whoever stands on it after a
0.7 s warning. Only the `pit` trap reacts to being knocked in. Ordinary bouts have no traps at all until issue 010 connects them.

## What to do

1. Build on issue 010's `hazards` list. Add one spike bed to the temple and one to the garden, 1 unit in radius, on a free spot (`trapSpots`) away from the start positions.
2. Make this one always up: visible spikes, trigger `knock`. `knockedIn` is called for hard pushes only, so walking past is safe. 5% of life, a short bleed through `dots`, 3 s rest for the same fighter.
3. Fighters walk around it: treat it like a low obstacle in `route` and `steer`, but let pushes and slides cross it (`constrain` must not stop them).
4. The AI kicks and bashes toward it, as with the wall (`closeMove`).
5. Draw it on the floor so it reads as a hazard, with blood on the spikes after a hit.

## Watch out for

- The same rule as issue 010: a decided bout and its replay must use the same hazards.
- Shooters gain from more knockback targets less than blades do: run `node tools/arena-balance.ts all` before and after, and keep every weapon within 30–70%.
- Bodies must not get stuck on it or orbit it: check that no bout in 200 seeds lasts over 100 s.

## Done when

- About one bout in four has a spike hit on those maps, and the balance and replay tests pass.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch ten bouts on each map. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
