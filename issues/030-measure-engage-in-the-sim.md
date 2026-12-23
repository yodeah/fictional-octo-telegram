---
title: Make watched hunts match the hunt odds
status: open
depends_on: []
priority: 5.0
tokens: 6k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the odds shown on a hunt match what you see when you watch it.

## What happens now

The old claim (watched kills take 1.3–1.9× the idle time) no longer holds. Measured with 10 bouts each, a `sampleShade` four levels above the enemy, time to kill in the arena ÷ on the hunt:

| Enemy | Blade | Bow | Staff |
| --- | --- | --- | --- |
| Drowned Legionary (16) | 1.17 | 1.09 | 1.56 |
| Ember Cultist (30) | 1.16 | 1.23 | 0.98 |
| Hollow Duelist (44) | 1.32 | 1.26 | 1.42 |
| Slag Marksman (51) | 1.20 | 0.95 | 0.88 |
| Grave Warden (66) | 1.10 | 0.97 | 0.87 |
| Storm Wraith (74) | 0.99 | 0.87 | 0.92 |

So `engage()` (0.5, or 0.42 for a blade chasing) in `idle/src/rules/combat.ts` is right on average. What is off is survival: against the Ember Cultist, blades and bows won only 4 of 10 arena bouts and staves 5 of 10,
although the hunt says a kill costs 67–81% of your life, near the edge of safe. `sampleShade` wears plain gear, and no food was eaten on either side.

## What to do

1. Add `idle/tools/hunt-check.ts` that prints this table for every hunt enemy and the three styles with 30 bouts each: arena wins, both times, both shares of life lost, and the ratio.
2. Don't change `engage()` globally. List the pairs where the ratio is outside 0.8–1.3 or a "safe" hunt wins under 70% of its bouts.
3. Fix the worst pairs on the arena side, where watching disagrees: start with the caster enemies (Ember Cultist first). Their spells use `spellPower` and mana that the idle formula doesn't know. Tune the enemy's own
   `fighterFrom` values in `enemyFighter` (`build.ts`), for example a mana or power factor for staff enemies.
4. Add a test with a smaller sample (three enemies, 20 bouts) that pins the ratio within 0.7–1.4.

## Watch out for

- How the hunt view plays a bout: `planBout` in `huntBout.ts` picks a seed the shade wins, so players mostly notice length, not losses. The Pit, the story duels and "watch" bouts do show losses.
- Changing the idle side moves every pacing number. Avoid it here.

## Done when

- The tool runs in about a minute, its table is in this issue under Result, and no safe on-level hunt wins fewer than 70% of its arena bouts.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Watch a hunt of the Ember Cultist with each style. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
