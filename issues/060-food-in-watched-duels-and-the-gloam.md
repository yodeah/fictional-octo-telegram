---
title: Food in watched duels and the Gloam
status: open
depends_on: []
priority: 1.7
tokens: 18k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** cooked food matters in duels: a fighter eats once or twice in a bout.

## What happens now

Food works on hunts only: one meal per hunt, `rationHeal` heals half of `FOOD_HEAL[tier]` after each kill. `fighterFrom` passes nothing about food to the sim. The sim has a similar action: casting a `self` spell with a windup that can be interrupted (`applySupport`, `supportScore`).

## What to do

1. Entry field `food?: { heal: number; bites: number }`: heal = `FOOD_HEAL[tier]` capped at 25% of life, two bites. `createFighter` copies it to the kit by itself.
2. In `decide`, below 45% life with no foe within 3 units, or while the rival is staggered or frozen: an action `eat`, windup 0.7 s, moving at 40% speed, interrupted by any hit that isn't a glance (the bite is lost). Not again within 6 s.
3. Emit `eat` and reuse the `heal` event. The pose: `self` with the off hand to the mouth. "ATE" as a small label.
4. Who has food: you, with your chosen ration (`shade.rations`), one item used per bout you start in the Gloam or on the ladder. Bots by `hash(name:food)` in about half the cases, at their tier − 1. In hunts watched live, food stays as it is now.
5. Pay for it in `resolveAttack`, not in the view. Watching a replay is free.
6. Balance with 60 bouts per style: food for both sides must not change win rates by more than 3 points, food on one side should be worth 8–12.

## Watch out for

- **Decided and shown bouts must match:** the slots given to `runBout` and to `Watch` have to include the same food.
- Bouts get longer. Keep the median under 35 s, or make healing half as strong after 60 s.
- Fighters without `food` must keep the identity HASH.
- Shooters find it easier to eat at a distance: count that in the balance check.

## Done when

- Tests pass, eating and being interrupted are both visible in the arena, and the Gloam says which meal you bring.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
