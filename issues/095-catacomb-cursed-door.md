---
title: Catacomb cursed door
status: open
depends_on: []
priority: 3.8
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** a cursed door: take a penalty for the rest of the run, get a much better boon.

## What happens now

`doorsFor` in `catacombs.ts` offers fight, elite, font and hoard doors by `ROOM_WEIGHTS`. Boons are drawn after a room, with rarity odds `RARITY` or `ELITE_RARITY`. `Run` holds `boons`, `hp` and `maxHp`. Creature strength comes from `creatureSlot`, the champion's from `championSlot`.

## What to do

1. A door kind `cursed`: only after the first third of the run, at most one per run (derive it from `run.path`), weight about 8, never in the last two rooms.
2. Its room is a normal fight. Before entering, the strip names the curse, and winning gives a choice of three boons that are all Rare or Epic.
3. Three curses, in `run.curses?: CurseId[]`: **Heavy Chains** (one dash fewer), **Thin Blood** (healing after rooms halved), **Marked** (creatures deal 12% more). Pick one by the room's seed.
4. Apply them in `championSlot`, `heal` and `creatureSlot`. Show them beside the held boons (`HeldBoons`) with their own color, and draw a sign over the door in `drawSign` (`render.js`).
5. `tools/catacombs.ts`: teach the bot player to take it when above 70% life, and compare clear rates with and without.

## Watch out for

- `doorsFor` must return the same doors each time it is asked, and saved runs from before must continue. Adding a kind changes the weighted draw for the same seed, so a run in progress would show other doors after the update. Keep a `v: 2` on new runs and the old table for `v: 1`.
- `roomTitle`, `gives`, `Path` and the CSS switch on `kind`: TypeScript will list the places.
- `tests/catacombs-balance.test.ts` bands must hold.

## Done when

- The door shows up in roughly a third of runs in dungeon II, its price is clear before you go in, and clear rates stay in the bands.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Play a practice run through one. Update `docs/catacombs.md`. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
