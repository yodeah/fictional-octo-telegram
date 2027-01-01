---
title: Carry the showcase attributes into the RPG when 3D fights replace the 2D arena
status: on-hold
depends_on: []
priority: 51.3
tokens: 40k
tags: [open-issue, on-hold]
source: docs/mechanics.md
---

**On hold until the user puts the 3D fighters into the game, and chooses how the ten attributes become the player's.**
This is the start of [stage 3](../docs/game-3d-plan.md#stage-3--fights-that-count) of the plan for 3D fights in the game.

The 3D showcase has [ten attributes](../docs/mechanics.md#attributes-in-the-3d-showcase), the RPG five: Attack, Strength, Defence, Ranged and Magic. The ranks fit
(1 to 99 in both). These do not:

- **Points.** A level 100 shade has 107 points. Over ten attributes that is about eleven each. Suggested: the player trains the five he knows, and the other five come from what he
  already has: Vitality from level, Agility from armor weight and evasion, Endurance from Defence, Weapon mastery from Attack, Combat intelligence from the opponent's rank.
  That needs no save migration. Ten trained stats would need one, and new presets.
- **Evasion.** The RPG contests Attack with Defence and armor evasion, the showcase with Agility. Keep one of the two.
- **One roll.** A rated bout rolls hits and scales damage by itself. With `duel.adjustHit` on top, a blow would be scaled twice, so a bout uses one of them.
- **Staggers.** In rated bouts only Defence resists them (`stanceLimit` in `sim-core.js`). Strength has to count there too, half as much as Defence.
- **Milestones.** Techniques, signatures and boons only work in rated bouts.
- **Idle hunts** use `combat.ts`. Whatever the arena reads has to count there too, or the shown odds are wrong.

**Done when:** one set of rules decides 3D bouts and idle hunts, a shade's trained stats change both, and the Encyclopedia says so.
