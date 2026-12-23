---
title: Catacombs C8 · Playtest and tune
status: failed
depends_on: [5]
priority: 100
tags: [open-issue, failed]
source: docs/catacombs-build.md
---
Do stage C8 from [the build guide](../docs/catacombs-build.md) and nothing beyond it. Read the whole
guide and [the design](../docs/catacombs.md) first, and follow "Rules for every stage". When done, update
the guide's Status table. Its "Prompt for the next agent" hand-over is not needed: the queue replaces it.

## Result

The C8 work is done in the checkout but **not committed, pushed or deployed**: Claude Code auto mode blocked the
command that committed, pushed and started the Pages workflow ("Destructive or Unwanted Actions"). It needs the
user's approval. The build guide's Status table already says C8 is done; that holds once this is committed.

**Changed:** melee easing below level 30 from 0.8 to 0.9; Grave Mending from 5 / 8 / 12% to 8 / 12 / 17%;
`tools/catacombs.ts` gained `--boon=` and boss fight length; `docs/catacombs/prototype/` deleted; issues 091–100
added with their backlog rows. Figures and what was left alone are in `docs/catacombs.md`.

**Left for the user:** whether a run is worth 2 Energy (issue 100).

**Checks:** 231 tests, typecheck and build passed. In the preview: new shade, hunt, a Fight Sim bout to victory,
and no sideways scrolling; the only console error is the service worker fetch one already in issue 032.

**Left unchecked:** not five runs per dungeon. Four dungeon I runs were driven through the screens, mostly
skipped, and only a few rooms of I and III were watched; II was not opened. No phone.

**What to try:** `npm run build && npm run preview` in `idle/`, then Catacombs, Varro, level 10, dungeon III, and
take Grave Mending if offered.

**Uncommitted:** `CHANGELOG.md`, `docs/catacombs.md`, `docs/catacombs-build.md`, `docs/fighting-plan.md`,
`docs/mechanics.md`, `docs/catacombs/prototype/` (deletions, staged), `ideas.md`, `fighting-ideas.md`,
`idle/src/rules/catacombs.ts`, `idle/tools/catacombs.ts`, this file and `issues/091`–`issues/100`.
