---
title: Catacombs C6 · Hades-style room pool
status: done
depends_on: [3, 87]
priority: 100
tags: [done]
source: docs/catacombs-build.md
---
Do stage C6 from [the build guide](../docs/catacombs-build.md) and nothing beyond it. Read the whole
guide and [the design](../docs/catacombs.md) first, and follow "Rules for every stage". When done, update
the guide's Status table. Its "Prompt for the next agent" hand-over is not needed: the queue replaces it.

## Result

Commit `f8e7ff0`, pushed and deployed to GitHub Pages.

Try: `npm run build && npm run preview` in `idle/`, open Catacombs and watch a few rooms of dungeon I and II,
then Skip to the boss to see the gate. `fight.html?map=temple-ring` (or any `temple`, `forge` or `garden` with
`-open`, `-wall`, `-colonnade`, `-hall`, `-ring`, `-split` or `-gate`, `~` for the mirror) opens one floor, and
`tools/rooms.html`, served from `idle/` by any static server, shows them all.

Left unchecked or short of target:

- Not tried on a real phone; checked at 375 px and desktop width in the desktop browser.
- The font's basin is painted but no screen shows it until C6a makes the font a room.
- Floors in one setting share their paving and litter kinds; the stone, the middle of the floor and the size set
  them apart.
- Dungeon II is 70% for a blade at level 10 (target 40-65%) and III is 23% for a blade at level 30 (target
  25-50%). Left for C8.
