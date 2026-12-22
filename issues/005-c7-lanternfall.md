---
title: Catacombs C7 · Lanternfall: Energy and rewards
status: done
depends_on: [4, 88, 89, 90]
priority: 100
tags: [done]
source: docs/catacombs-build.md
---
Do stage C7 from [the build guide](../docs/catacombs-build.md) and nothing beyond it. Read the whole
guide and [the design](../docs/catacombs.md) first, and follow "Rules for every stage". When done, update
the guide's Status table. Its "Prompt for the next agent" hand-over is not needed: the queue replaces it.

## Result

Commit `1dd0acb`, pushed and deployed; the live `/idle/` page serves the new build.

**What to try:** `npm run build && npm run preview` in `idle/`, open Lanternfall with a shade of level 5 or more,
then the **Catacombs** tab. Descend, clear a room, reload mid-fight, Resume, and walk out or finish the run.

**XP was cut hard.** At the planned 40 / 60 / 80% of a level, level 50 came far more than 10% sooner. A clear now
pays 2 / 3 / 4%. At those figures the average day of reaching level 50 (pacing seeds 1–8, players who spend every
Energy here) is 14.1, 12.1 and 12.1 at 1, 3 and 8 visits a day, against 15, 12.9 and 13.3 without. Single seeds
differ by up to two days. Over 90 days level 100 still comes 12–16% sooner (seed 7). This is far less XP than the
same Energy pays in the Gloam, which `pacing.js` does not model. C8 should look at it.

**Left unchecked:** no phone, screen reader, keyboard-only or reduced-motion pass of the new screens. In the
preview one dungeon I clear, one fall, one walk-out and a reload mid-fight were played; II and III were not.
The browser pane logged "An unknown error occurred when fetching the script" on page loads, not traced.
The daily Energy bonus is still claimed only by visiting the Gloam. No shortcut was added to the start screen
(its grid holds six).
