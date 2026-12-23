---
title: Unique collection page
status: open
depends_on: []
priority: 2.5
tokens: 12k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** a Collection page: every unique as a card, found ones painted, the rest as outlines with where to look.

## What happens now

130 uniques are data in `uniques.ts` (rarity, source, lore). `uniqueSource` in `ItemView.tsx` turns a source into text, `ItemArt` draws each, and `rarityOf` gives the frame. The Encyclopedia lists them in long paragraphs. The save doesn't remember what was found and then sold: only the Pack and what is worn.

## What to do

1. `shade.found?: string[]` of unique types. Add on every way in: `stow`, `craftMasterwork`, errands' rewards and `buyWare`. Use one helper `discover(shade, key)` in `shade.ts`. `addItem(pack, key)` only gets the pack, so call the helper beside it in each of these places.
2. Fill it once for old saves from the Pack, worn gear and Journal entries with an `itemKey`.
3. A page at `#encyclopedia/collection`: a total ("38 of 130") and a count per rarity, filters for zone, slot and rarity, and cards grouped by source enemy. Found: art, name, lore. Not found: the art darkened with CSS `brightness(0)`, "???", the enemy and the odds.
4. A tap on a found card opens its item page.
5. Link to it from the Pack and from the enemy dialog ("2 of 7 found here").
6. Rewards: at 25, 50, 100 and all 130, a line in the Journal and obols. Titles come with issue 057.

## Watch out for

- 130 pictures at once are slow on a phone: `loading="lazy"` for images, and check how `ItemArt` draws (canvas or SVG).
- Uniques exist in several metals and with a plus: count by type.
- Odds shown must come from `uniqueDrops`, not be written by hand.

## Done when

- The page scrolls smoothly at 375x812, a new find appears at once, and an old save shows what it holds.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
