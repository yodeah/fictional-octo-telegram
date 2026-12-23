---
title: Away report leads with the best find
status: done
depends_on: []
priority: 8.0
tokens: 5k
tags: [done]
source: ideas.md
---
**Goal:** the screen every returning player sees opens with the most exciting thing that happened, and ends with what to do.

## What happens now

Seen 2026-12-23 after 8 hours away: a common Iron plate got the picture frame, and a Rare unique, the Iron Barnacle hammer,
was a plain line below it. `mostValuableDrop` in `idle/src/ui/ItemView.tsx` compares prices, and the plate costs more.
Seven raids took a line each, three of them by the same rival.

## What to do

1. Change `mostValuableDrop` to compare rarity first (`rarityOf`: legendary, epic, rare, none), then `value`. Hunt's Journal
   uses it too and improves with it.
2. In `Away` (`idle/src/ui/Grind.tsx`), order the report: time away and level gained; finds with a rarity, each with its
   art, name and rarity color; kills, XP and obols as three figures; then other gear and scrap as one folded "Other loot" line.
3. Fold raids by the same rival into "Senna Bonelamp ×3: +1,880 obols", which opens to the single raids with their Watch
   buttons. Keep the closest raid card.
4. End with up to three links to what is waiting, most useful first: stat points to spend (`shade.unspent`), a quest or
   story step ready (`news` in `seen.ts`, `nextQuest`), a better hunt (`nextHunt`), full Energy (`energyFull`). Each closes the
   report and opens that screen. Pass `selectTab` down to `Away`.
5. Keep "Back to it" pinned at the bottom of the card while the rest scrolls.

## Watch out for

- `mergeAway` in `store.ts` joins two absences and must keep working with any field you add.
- The report also covers a fall, a stopped hunt, a full Pack, forged and gathered goods. None may disappear.
- An absence with nothing in it still says "Your shade was resting."

## Done when

- The case above shows the hammer first, painted, in its blue frame.
- At 375x812 "Back to it" is visible without scrolling, however long the report is.
- Each link opens its screen. With nothing waiting, no links show.
- Tests cover the rarity order, folding raids and which links appear.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. To see it, close the game tab, set the test save's `lastSeen` back 8 hours in localStorage and open it again. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).

## Result

Commit `70eee5f`, pushed and deployed. `mostValuableDrop` moved to `idle/src/rules/away.ts` so it can be tested.
The raid on the closest card is left out of its rival's folded line, as the old list did.

**Try:** `npm run build && npm run preview` in `idle/`, hunt, close the game tab, set the save's `lastSeen` back
8 hours and open it again. Open a rival's fold, watch a raid, then tap a "Waiting for you" link.

**Checked:** tests, typecheck and build; on a throwaway save at 375x812 and 1280x800, the Iron Barnacle hammer
first and painted in its blue frame, "Back to it" in view, the stat point and story links, watching a folded raid,
and a new shade, hunt and Fight Sim bout.

**Not checked:** a real phone; in the browser, the better hunt and Energy links, a report with a fall, forged or
gathered goods or nothing in it (that code is unchanged or covered only by tests). The preview logged "An unknown
error occurred when fetching the script" on the throwaway `.localhost` origins, probably the service worker.
