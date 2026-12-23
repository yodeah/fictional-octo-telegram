---
title: Gate Hound fire leaves burning floor
status: open
depends_on: []
priority: 5.0
tokens: 4k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** once the Gate Hound is Unchained, its fire leaves burning floor behind.

## What happens now

The Hound turns `Unchained` below 30% life (`BOSSES['gate-hound'].phases` in `catacombs.ts`: haste 1.25). Its `fire` spell sends three fireballs down marked lanes and leaves nothing. The Bellows Keeper's slag already leaves pools with
`addPool(duel, by, spot, def)` in `idle/public/engine/sim.js`, which places a lasting `pool` trap that everyone but its team must walk around.

## What to do

1. Look up how `slag` passes its pool numbers to `addPool` in `releaseCast`, and give the Hound's `fire` the same field, active only when it is unchained.
2. When a fireball ends (hits someone, a wall or runs out), leave a pool there: radius about 0.8, 3 s, half the damage of a slag tick. At most 3 pools at a time.
3. Pools come from projectiles here, so do it in `stepProjectiles` where `p.life` reaches 0 for `p.cast` shots with a pool, away from the room's edge.
4. The drawing is already there for `pool` traps. Check the color reads on the temple floor.
5. Tests in `tests/boss-spells.test.ts`: no pools before Unchained, at most 3 after, and they disappear when the bout ends.

## Watch out for

- `skirt` and `heed` steer champions around lasting warnings; three pools in a small gate room must not trap one. Check that no boss bout in 200 runs lasts longer than before by more than 20%.
- Run `node tools/catacombs.ts`: dungeon I must stay in the clear-rate band of `tests/catacombs-balance.test.ts` for all three styles. If it gets harder, lower the pool damage first.

## Done when

- The tests pass and the pools can be seen in a level 10 practice run of the Flooded Stair.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Play practice dungeon I to the boss. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
