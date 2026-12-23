---
title: Hybrid and set bonuses
status: open
depends_on: []
priority: 3.0
tokens: 10k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** carrying two styles is a real choice, and a few pairs of relic and unique weapon are worth collecting together.

## What happens now

A second damage stat does little: `combatLevel` counts it half, and `bestArm` in `combat.ts` draws the secondary only when it kills this enemy faster, at a cost of 0.6 s (`SWAP_SECONDS`). A pure build has the higher main stat and wins. In the 90-day pacing run, "Ranged + magic" is at level 95 on day 90 against 98–100
for focused builds, and on day 30 at 57 against 68–70. There are 48 relics and 54 weapons with a name of their own, with no link between them.

## What to do

1. **Second Hand:** if weapon and secondary are of different styles, the first 3 s after a swap deal 20% more in the arena (`swapWeapon` in `sim.js` knows the moment), and on hunts the shade kills 6% faster. Needs 25 points in both stats.
2. **Pairs:** a table `pairs` in a new `idle/src/rules/pairs.ts`: `{ relic, weapons, name, text, sig }` with `sig` a `HuntSignature`, plus the arena part as stats. Three to start: Eelskin cord with a bow unique from the Temple (crit +4%), Heart of the Last Ember with the Pyre-priest's censer (power 1.05), Broken chain
   link with a flail unique (foeDps 0.94).
3. Apply both in `combatant` and `fighterFrom` through one function `setBonus(loadout, stats)`.
4. Show active bonuses on the paper doll in the Pack, and "Pairs with …" on both item pages.
5. Tests: no pair gives over 8% kills an hour, and the hybrid pacing profile gains at least four levels on day 30 without passing the focused ones.

## Watch out for

- Techniques on hunts (issue 035) also combine signatures. If it's done, use its `combine`.
- `combatant` is recursive for the secondary (`alt`): apply the bonus once.
- Bots carry no relics or secondaries, so they don't change.

## Done when

- The pacing table shows the gain, and each pair is visible on both items.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Run `node tools/pacing.js --days 30` before and after. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
