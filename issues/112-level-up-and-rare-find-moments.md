---
title: Level-up and rare-find moments
status: open
depends_on: []
priority: 6.3
tokens: 8k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** a level or a rare find feels like an event, wherever the player is in the game.

## What happens now

Seen 2026-12-23: a new shade's first level-up and first sword changed nothing on screen. Both only add a line to the Journal,
at the bottom of a page over 3,700 px long. The toast in `Grind.tsx` is used for errors and replies only.

## What to do

1. **Source.** `useGame` in `idle/src/state/store.ts` gets a `Report` from every catch-up, with `fromLevel`, `toLevel` and
   `drops`. Turn a report into moments with a pure function `momentsOf(report, shade)`: a level gained, and each find whose
   `rarityOf` is set. Also the very first weapon.
2. **Both paths.** `tick()` and `act()` both catch up, and `act()` throws its report away. Collect from both, or a level gained
   on a button press is lost.
3. **Not when away.** Only for time in the open game. An absence (`AWAY_SECONDS`) belongs to the away report.
4. **Level banner.** Slides in under the app bar for 3 s: "Level 12", "+1 stat point" (or where it was spent), and a new
   technique, dash or weapon metal if this level's points opened one. Tapping it opens Shade.
5. **Find card.** For a unique: its painting large in the rarity frame, the name, the lore line (`uniqueOf(key).lore`), with
   **Equip** when it can be worn and **Close**. Use blue, purple or gold light by rarity, as the `rarity-*` classes do.
6. **Queue.** Show one at a time, finds after levels. Several levels at once become one banner. With more than three finds
   waiting, show the best and "+4 more in your Pack".
7. **Try it.** `?moments` in the address shows one level banner and one card per rarity with sample data, and never touches
   the save.

## Watch out for

- Don't cover a watched bout, a Catacombs run or the tutorial bar. Wait until they close.
- Use transforms and opacity only, no canvas loop. With reduced motion the banner appears without moving.
- Use `role="status"` and don't take the keyboard focus for a banner.
- Leave one place where issue 8 can play a sound. Add none here.

## Done when

- A new shade sees a banner at level 2 and a small one for its first sword, on any screen.
- `?moments` shows all four, legible at 375x812 and 1280x800.
- Eight hours away gives the away report and no banners after it.
- Tests cover `momentsOf`: nothing, a level, two levels, a unique, both together, and a common drop.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Raise a new shade to level 2 (about 35 seconds) to see the real thing. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
