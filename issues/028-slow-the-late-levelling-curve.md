---
title: Slow the late levelling curve
status: open
depends_on: []
priority: 5.0
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** a player who visits daily is still climbing on day 90, with the first two weeks unchanged.

## What happens now

`xpToNext` in `idle/src/rules/curve.ts` is `50 × L^2.1 × 1.02^L`. `node tools/pacing.js` (90 days, seed 7, run 2026-12-23):

| Profile | Day 7 | Day 30 | Day 90 | Level 50 | Level 100 |
| --- | --- | --- | --- | --- | --- |
| Casual blade, 1 visit a day | 34 | 68 | 100 | day 15 | day 83 |
| Attentive blade, 3 visits | 39 | 70 | 98 | day 12 | — |
| Strength + defence | 39 | 71 | 100 | day 12 | day 72 |
| Mage, 3 visits | 32 | 68 | 100 | day 18 | day 85 |
| Magic only | 26 | 41 | 60 | day 57 | — |

So the numbers in the old report (level 100 by day 70 for every build) are no longer right, but one visit a day still finishes before day 90.

## What to do

1. Steepen only the top: for L above 50, multiply by `g^(L − 50)`. Try g = 1.02, 1.03 and 1.04 and pick the one that puts the attentive blade at level 85–90 on day 90 and no profile at 100 before day 110
   (`--days 120`).
2. Levels up to 50 must cost exactly what they do now.
3. Check what is derived from the curve: `totalXpAt`, `hoursToReach` and the bots' levels (`bots.ts`), `pkXp`, and the Catacombs' pay (`DUNGEONS[..].xp` is a share of `xpToNext`).
4. Refresh the day columns in `docs/items-plan.md` ("The 90-day curve") and the numbers in `docs/mechanics.md`.

## Watch out for

- Existing shades keep level and `xp` into the level. Their `totalXp` was earned on the old curve, and the Highscores rank by `totalXp`, so a level 80 player would drop behind level 78 bots. In the save's
  load step raise `totalXp` to at least `totalXpAt(level) + xp` (it is a display figure, and only ever goes up). Cover that with a test.
- PK and Catacombs pay a share of the next level, so they grow with the curve and could become the best way to level. Compare the "Catacombs: blade" profile before and after.
- Quests and items asking for levels 62–85 arrive later. Check none of them lands after day 90 for the attentive blade.

## Done when

- The table above, measured again, meets step 1, and days to level 25 and 50 are the same as before for every profile.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Include the before and after pacing tables in this issue under Result. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
