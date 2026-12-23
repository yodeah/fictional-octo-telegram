---
title: Catacomb pair boons
status: open
depends_on: []
priority: 3.0
tokens: 10k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** two particular boons held together unlock a third, stronger one, so runs get a plan.

## What happens now

`BOONS` in `catacombs.ts` has 12 boons with three ranks each. `championSlot` turns them into `blessings` (ember, storm, leech, ward, fury, swift) and stat factors. The sim applies those in `boonOnHit` and `applyBoon` (`sim.js`). Taking a boon you hold raises its rank. No boon knows about another.

## What to do

1. Add `PAIRS`: four pairs to start with.
   - **Wildfire** (Ember Stride + Storm Chain): the arc also sets its target burning.
   - **Blood Price** (Blood Thirst + Red Fury): healing from blows doubled under half life.
   - **Barrow Wall** (Stone Skin + Ash Ward): the ward returns once when it breaks.
   - **Ferry Wind** (Swift Shade + Long Breath): each dash heals 1% of life.
2. When both halves are held, the next boon choice offers the pair in place of one card, marked "Pair". It has no ranks. Store it in `run.boons` with its own id.
3. In the sim, read it as further `blessings` in `boonOnHit`, `breakWard` or `startDash`. Announce each when it fires, as the others are.
4. On the boon cards, show "Pairs with …" when you hold the other half.
5. `tools/catacombs.ts`: report how often a pair is completed and the clear rate with it.

## Watch out for

- The draw for a room is seeded. A run already in progress must keep offering what it would have, so only new runs get pairs (see the version idea in issue 095).
- `HeldBoons`, `BoonPick` and `Result` list boons by id; check they handle ids without ranks.
- A pair may lift the clear rate for those who find it, but overall rates must stay within `tests/catacombs-balance.test.ts`.

## Done when

- Each pair has a test that shows its effect in a seeded bout, and about one dungeon III run in five completes one.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Play a practice run that completes a pair. Update `docs/catacombs.md`. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
