---
title: Catacomb first-clear trophies
status: open
depends_on: []
priority: 3.8
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the first clear of each dungeon gives a named trophy you can't get anywhere else.

## What happens now

`settle` in `delve.ts` pays XP and obols and adds the dungeon to `record.cleared` on the first clear. Nothing else marks it. Uniques are data in `uniques.ts` with a `source` (drop, craft, quest, slayer), numbers in `gear.ts` and art through `ItemArt`.

## What to do

1. Three relics, one per dungeon, so they suit every build: **Hound's broken collar** (I, about +2 Defence +2 Attack), **Bellows valve** (II, +3 Strength, +3 Magic, +3 Ranged) and **Pale lantern glass** (III, +2 to all five). Compare with the relics of the
   same day in `docs/items-plan.md` and stay at or below them.
2. Add a source `{ from: 'catacomb'; dungeon }` to `UniqueSource` and its text to `uniqueSource` in `ItemView.tsx`.
3. In `settle`, when `cleared` gains the dungeon, add the relic. With a full Pack add it anyway, as `stow` does for uniques. Note it in the Journal as `rare`.
4. Players who have already cleared a dungeon get theirs: check on opening the Catacombs whether `cleared` has a dungeon whose trophy isn't in a new list `record.trophies`, and hand it over once.
5. Show it on the `Result` screen after the clear, and on the dungeon card ("Trophy: …", greyed until won).
6. Draw three item pictures in the style of the existing relic art.

## Watch out for

- Practice runs never settle; make sure they show no trophy.
- `stepDelve` refuses repeated steps and `paid` stops a second payment. Put the trophy inside the same guard.
- Selling one: `record.trophies` must keep a second from being given.

## Done when

- Tests cover first clear, second clear, old saves with `cleared` filled and a full Pack.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Clear dungeon I with a strong save in the preview. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
