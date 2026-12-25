---
title: Contact sheet and silhouette check
status: open
depends_on: []
priority: 99
tokens: 8k
tags: [open-issue, ready]
source: fighting-ideas.md
---

First in line: every look task in the [arena look plan](../docs/arena-look-plan.md) is judged on this page. Show windup, contact and follow-through, and add a switch that
turns every figure into a flat black silhouette.
**Goal:** one page shows every weapon pose, armor and enemy at arena size and flags looks that are too alike, so art changes can be reviewed at a glance.

## What happens now

- `tools/sprites.html` draws one fighter or creature: `?kit=&weapon=&armor=&rows=&facings=&unit=`.
- `idle/public/sprite-preview.html` with `engine/sprite-preview.js` steps through poses of one setup.
- Nothing shows the whole set. Issues 077, 081, 083 and 022 were waiting for it.

## What to do

1. Add `tools/contact-sheet.html`, a dev page next to `sprites.html` that loads the same three engine scripts. Sections:
   - **Weapons:** every key of `HadesData.weapons` with its main and `alt` shape at contact. For long thrusting weapons draw
     `thrust`, `thrust-mid` and `thrust-jab`, the looks `thrustReach` in `render.js` picks at ≥0.8, ≥0.55 and below of reach.
   - **Armor:** every key of `HadesData.armors` on the murmillo and sagittarius bodies, plus `appearance.bare`.
   - **Enemies:** every hunt enemy with its kit, gear and `enemyLook`, and the six creatures, normal and elite.
2. Two sizes with a switch: arena size on a phone (`unit` about 40) and 2×. Label each cell with its key.
3. Silhouette check: draw each armor and enemy as a filled mask at arena size in facing 2, compare every pair by overlap
   (shared pixels ÷ combined pixels) and list the pairs above 0.92 at the top of the page.
4. Enemy data lives in `idle/src/rules/enemies.ts` (TypeScript). Add a small Node script that writes the list the page needs to
   `tools/contact-sheet-data.js`, and say in the page how to refresh it.
5. Mention the page in `docs/fighting-plan.md` F1 and mark F1 done there.

## Watch out for

- `setResolution` clamps to 40–100 px per unit and clears the cache. Draw one section at a time.
- This is a developer page. Keep it out of `idle/public`, so it isn't shipped.

## Done when

- The page opens with no console errors and shows every weapon, armor and enemy, and adding one to `data.js` makes it appear without editing the page.
- The pair list is printed; put its first ten lines in this issue under Result.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Open the page itself in the browser too. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [fighting-ideas.md](../fighting-ideas.md).
