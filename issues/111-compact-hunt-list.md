---
title: Compact hunt list
status: done
depends_on: []
priority: 6.7
tokens: 6k
tags: [done]
source: ideas.md
---
**Goal:** choosing a hunt on a phone means comparing short rows, not scrolling through drop odds.

## What happens now

Measured 2026-12-23 at 375 px, in the Temple: the page is 4,266 px tall, the enemy list starts at 1,275 px, and its rows are
178 to 355 px high. Up to eleven drop odds stack in a narrow column. The portraits are 31 px and look alike.

## What to do, in `idle/src/ui/Hunt.tsx`, `HuntScene.tsx` and `style.css`

1. Give each row a 64 px portrait on its zone's painting (`stageArt`, as `.enemy-scene` does), the name and level, one line of
   "XP/h · obols/h · 36% life", and the button. Drop fight and rest seconds from the row.
2. Keep these in the row when they apply: Risky or Deadly with its chance, Needs Slayer, Your task, Quick kills, Draws your
   secondary.
3. Replace the drop strip with one picture: the rarest named unique of that enemy (`uniqueDrops`, `rarityOf`) that is neither
   in the Pack nor worn, with its odds. With none left, show its scrap.
4. Move what you removed into `EnemyDetails`, which opens from the name and portrait already: fight and rest time, weapon, and
   every drop with its odds.
5. After Hunt is tapped, scroll the `.card.current` card into view, without motion when reduced motion is set.
6. Move the hunt list above the location card (`Descent`), so it starts within the first screen and a half.

## Watch out for

- The tutorial uses `data-tutor="hunt"` on the first safe button and scrolls to it. Check lesson 1.
- `EnemyPortrait` paints a strip that CSS animates; its canvas size and the `steps(4)` animation belong together.
- Forge and Garden rows have longer names and purple or gold uniques. Check all three locations.
- Desktop rows should stay one line high.

## Done when

- At 375 px every row is at most 120 px high, also with a warning, and nothing is cut off or overflows sideways.
- All six Temple enemies fit in two phone screens.
- Every fact that left the row is in the enemy's card.
- Tapping Hunt shows the running hunt.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Look at all three locations, a risky enemy and one locked by Slayer. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).

## Result

Commit `bcb1f17`, pushed and deployed; the live `/idle/` page serves the same script and styles as the local build.

**Try:** `npm run build && npm run preview` in `idle/`, open Hunt, compare the rows, tap a name or portrait for every drop,
then start a hunt from low in the list.

Measured at 375 px in all three locations: rows are 107 px high (113 px with four warnings at once), the list starts at
603 px for a new shade and 698 px at level 14 and up, and nothing overflows sideways. At 700 and 1280 px rows are 81 px.

Differences from the issue:

- "Far beyond you" stays on the row, in place of the life share.
- A locked row shows "Locked" where the Hunt button was, beside its "Needs Slayer" warning.

**Left unchecked:** a real phone, scrolling with reduced motion set, and the service worker: the Browser pane logged
"An unknown error occurred when fetching the script" on the local preview, where no worker was registered.
