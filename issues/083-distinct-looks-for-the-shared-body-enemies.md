---
title: Distinct looks for the shared-body enemies
status: open
depends_on: [74, 154, 201, 203]
priority: 93
tokens: 12k
tags: [open-issue, blocked]
source: fighting-ideas.md
---

**Pose review, 2026-12-25:** every enemy also wears the same bright blue, in the flooded temple, the forge and the garden alike. Start each batch with a palette for its zone. Do this after [201](201-enemies-wear-their-armor.md) and [203](203-enemy-heads-in-profile.md), which fix the shared body itself.
**Goal:** every hunt enemy is recognizable on sight. 13 of the 19 enemies still wear a shared kit body.

## What happens now

`quarryLooks` in `idle/src/rules/build.ts` gives four enemies a look (Mire Lurker, Cinder Husk, Pale Banshee, Chained Gaoler), and the Tollkeeper has one in `Crossing.tsx`. The two Pit
Champions are the painted champions. The rest draw as plain blue-team fighters: Restless Shade, Shade Reaver, Bone Archer, Drowned Legionary, Drowned Centurion (Temple);
Ember Cultist, Forge Thrall, Hollow Duelist, Slag Marksman (Forge); Frost Revenant, Grave Warden, Storm Wraith, Garden Reaper (Garden).

## What to do

Work in three batches, one zone each, one commit per batch. The table in `docs/fighting-plan.md` F5 has the look direction for each enemy.

1. Add the ids to `EnemyLook` and `quarryLooks` in `build.ts`.
2. In `sprites.js`, add a `quarryPalettes` entry (main, deep, trim, skin, shade) and a head in `quarryHead`. Give each at least one change to the outline (hood, crest, helm, hump, trailing cloth), not
   only a color. `figure` already switches plate and robes by `enemyLook`.
3. Check each on the contact sheet (issue 074): no pair in a zone above the overlap limit.
4. Portraits come from the same sprites (`EnemyPortrait` in `HuntScene.tsx`), so look at Hunt, Slayer and the Encyclopedia too.
5. Add a test: every enemy has a look, or is on a short list of allowed exceptions (the Pit Champions).

## Watch out for

- Looks only: weapons, stats and moves stay (moves are issue 086).
- The story bosses reuse `thrall` and `warden` (`story.ts`), so they change as well.
- Bots in the Gloam use the shade bodies, not these.

## Done when

- All 13 are told apart at phone arena size, the test passes, and `docs/fighting-plan.md` says so.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Hunt each changed enemy once and watch the bout. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).
