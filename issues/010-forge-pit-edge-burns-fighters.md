---
title: Forge pit edge burns fighters
status: open
depends_on: [89]
priority: 3.8
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** in the Molten Forge arena, a fighter knocked against the pit's edge gets burned, in ordinary bouts too.

## What happens now

The Catacombs have this hazard (issue 089): `TRAPS.pit` in `catacombs.ts` (trigger `knock`, 6% of a champion's life, 0.4 s flash, 1 s rest), `knockedIn` in `sim.js` and `trapBurst`/`trapWound` in `render.js`. It only runs when `createBattle` gets
`options.traps`. Hunts, the Gloam, the Pit, the ladder, raids and the Fight Sim call `createBattle` without it. The trap is placed only when the arena has an obstacle of kind `pit`, and the forge has one.

## What to do

1. Put the hazard's numbers where the sim can find them without the rules: `hazards: [{ kind: 'pit', ... }]` on the forge map in `engine/data.js`. In `createBattle`, use `options.traps` if given, else the map's `hazards` when `options.hazards` is true.
2. Pass `hazards: true` from every player-facing bout: `FightView`, `Watch`, `runBout` and `boutResult` in `pit.ts`, `planBout`, raids and the Fight Sim.
3. Use 4% of life for ordinary bouts: they are shorter than a run.
4. A knock into the pit is announced ("SCORCHED") and logged in the Fight Sim.
5. Teach the AI a little: `closeMove` already prefers a kick when a wall is behind the rival (`wallBehind`). Count the pit's edge as a wall.

## Watch out for

- **Bouts must be the same wherever they are computed.** The Gloam decides a fight with `runBout` and then replays it from the seed in `FightView`. If only one of them has hazards, the replay shows another winner. Add a test that compares both for 50 seeds on the forge.
- Raids already recorded (`shade.raids`) replay from their seed: store a `hazards` mark on new records and replay old ones without it.
- `tests/sim-identity.test.ts` calls `createBattle` without options and must keep its HASH.
- Low-life kills by the pit credit the rival: `trapDamage` already does this for 1v1. Check 2v2.

## Done when

- The replay test passes, pits scorch fighters in all bout types on the forge map, and `tests/arena-balance.test.ts` still passes.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch forge bouts in the Fight Sim, the Cinder Pit and the Gloam. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
