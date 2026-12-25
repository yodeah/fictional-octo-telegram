---
title: New armors on enemies and bots
status: open
depends_on: [201]
priority: 4.0
tokens: 5k
tags: [open-issue, blocked]
source: ideas.md
---
**Goal:** the ten newer armors turn up in the world, on enemies, as loot and on rivals.

## What happens now

`gear.ts` has 20 armors, and the sutlers sell the newer ones (mail, linothorax, bonemail, hide, cloak, gambeson, shroud, vestment, rimerobe, habit). `enemies.ts` uses only leather, pelt, plate, segmentata, robes, scale, cuirass and mantle.
`dropTable` drops what an enemy wears, so none of the ten can be found. The bots' `archetypes` in `bots.ts` wear old ones too.

## What to do

1. Change enemies, keeping the style: Drowned Centurion `bonemail`, Ember Cultist `vestment`, Frost Revenant `rimerobe`, Storm Wraith `shroud`, Garden Reaper `cloak`, Bone Archer `hide`, Drowned Legionary `mail`.
2. Before and after, print `shadeHunt` for an on-level blade, bow and staff against each changed enemy. Keep time to kill and life lost within 5%. If one moves more, choose another armor instead of tuning.
3. Bots: add a second kit with a newer armor to each archetype.
4. Tests: every armor is sold or dropped somewhere, and the hunt odds stay in the band.

## Watch out for

- `makeBots` draws the kit with `rng.pick(arch.kits)`. A longer list changes which kit existing bots have, but not the number of draws, so names, levels and ranks stay the same. Check that with a test on two seeds.
- The level-up time of bots (`reachHours`) uses the enemies' odds, so the world's levels shift slightly. Compare the top ten before and after.
- Quests that ask for a piece an enemy used to drop (`errands.ts`, `story.ts`) must stay possible.

## Done when

- Each new piece is in its enemy's drop list and visible on the enemy and on some Gloam targets.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Run `node tools/pacing.js --days 30` before and after and put both tables' level columns in the commit message. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
