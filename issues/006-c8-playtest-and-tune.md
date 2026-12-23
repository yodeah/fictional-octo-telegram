---
title: Catacombs C8 · Playtest and tune
status: done
depends_on: [5]
priority: 100
tags: [done]
source: docs/catacombs-build.md
---
Do stage C8 from [the build guide](../docs/catacombs-build.md) and nothing beyond it. Read the whole
guide and [the design](../docs/catacombs.md) first, and follow "Rules for every stage". When done, update
the guide's Status table. Its "Prompt for the next agent" hand-over is not needed: the queue replaces it.

## Result

Commit `c34539f`, pushed and deployed on 2026-12-23 after the user approved it.

**Changed:** melee easing below level 30 from 0.8 to 0.9; Grave Mending from 5 / 8 / 12% to 8 / 12 / 17%;
`tools/catacombs.ts` gained `--boon=` and boss fight length; `docs/catacombs/prototype/` deleted; issues 091–100
added. Figures and what was left alone are in `docs/catacombs.md`. Whether a run is worth 2 Energy is issue 100.

**Checks:** 231 tests, typecheck and build passed.

**Left unchecked:** not five runs per dungeon; dungeon II was not opened; no phone.

**What to try:** `npm run build && npm run preview` in `idle/`, then Catacombs, Varro, level 10, dungeon III, and
take Grave Mending if offered.
