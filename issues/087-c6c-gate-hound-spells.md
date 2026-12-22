---
title: Catacombs C6c · Gate Hound howl, fire and leap
status: done
depends_on: [3]
priority: 100
tags: [done]
source: docs/catacombs-build.md
---
Do stage C6c from [the build guide](../docs/catacombs-build.md) and nothing beyond it. Read the whole
guide and [the design](../docs/catacombs.md) first, and follow "Rules for every stage". When done, update
the guide's Status table. Its "Prompt for the next agent" hand-over is not needed: the queue replaces it.

## Result

Commit `2b00a6e`, deployed to GitHub Pages.

Try: `npm run build && npm run preview` in `idle/`, open Catacombs, pick Cassian and dungeon I, and Skip to
the last room to watch the Gate Hound (Varro mostly gets the howl; fire and the leap need distance). Sprite
Preview has a Spell picker for the Gate Hound.

Left unchecked or short of target:

- Not tried on a real phone; checked at 375 px and 1280 px in the desktop browser.
- Dungeon II is 65-72% for bow and staff at most levels (target 40-65%); III is 17-25% for blade and bow at
  level 90 (target 25-50%). Bow boss fights run 38-45 s. Left for C8.
- The design's burning floor after Unchained is not built; it needs C6b's traps.
- A freeze can still cut a spell off; bash, kick, stagger and wall slam can't.
