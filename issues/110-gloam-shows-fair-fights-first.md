---
title: Gloam shows fair fights first
status: done
depends_on: []
priority: 7.5
tokens: 4k
tags: [done]
source: ideas.md
---
**Goal:** the first rivals a player sees in the Gloam are ones worth attacking.

## What happens now

Seen 2026-12-23: the page is 8,300 px tall on a phone. The list sorts by Bloodmark, then level, then purse, so a level 34
shade (in poor gear) saw 1, 0, 2, 1 and 1 wins of 8 trial bouts before the first even fight, in sixth place.
`useOdds` already works out those wins, but nothing sorts by them.

Issue 032 decides which shades are in the list (the nearest, with at most three Bloodmarked). This issue only orders and
folds them, so do 032 first and keep its choice.

## What to do, in `idle/src/ui/Gloam.tsx`

1. Once all shown targets have odds, order them by expected gain: win share × obols won minus loss share × obols lost
   (`goldTaken`, `failedAttack`). Break ties by XP. Keep the logic in a pure function in `rules/odds.ts`.
2. Until then keep today's order and show "Sizing them up…". Reorder once, when the last odds arrive, and not again until
   the list itself changes. A row must not move while a finger is on its way to Attack.
3. Make rows compact: name, level and style, wins of 8, what a win pays, Attack. Gear opens on tap. Bloodmarked stays as a tag.
4. Show the best three, with "Show all 12" below.
5. If the best target wins 2 of 8 or fewer, say so above the list: "Every rival here is likely to beat you. Better gear or a
   few levels first." Link to the Pack.
6. Fold "Your Sworn", "The Ladder" (1v1 and 2v2) and "Raided" with `<details>`. Leave Energy, the Vault and Targets open.

## Watch out for

- The tutorial flashes `data-tutor="attack"` on the first enabled Attack button. It must still find one.
- `targets` is rebuilt every 10 s from the bots' state. Key your order by the bots' ids and don't re-sort on each rebuild.
- Trial bouts use other seeds than the real attack. Keep the sentence that says so.

## Done when

- The even fight above comes first, and nothing moves after the one reorder.
- The page is under 3,000 px at 375 px wide with everything folded.
- Attack, Recruit, Challenge and Watch all still work.
- A test covers the order, ties and the "likely to beat you" case.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Attack one rival and watch the bout to its end. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).

## Result

Commit `13b12a4`, pushed and live on GitHub Pages. Auto mode first blocked the worker's commit and deploy, so they ran
after the user approved them.

**Try:** `npm run build && npm run preview` in `idle/`, then open the Gloam with a combat level 10 or higher shade.

**Checked:** typecheck, 255 tests and build. In the preview at 375x812: one reorder, 1,914 px folded, Attack watched to
its end, Recruit, 2v2, Challenge, a raid's Watch and the Pack link; 1280x800 layout; a new shade's hunt and a Fight Sim
bout. The only console error left on the right address was the pane's known service worker fetch error.

**Open:** the order is by expected obols, as written above, so with a full purse a richer 3 of 8 can sit above a 4 of 8
with few obols. Ties go to XP times win share, so with empty purses a rival you can't beat doesn't lead. The tutorial's
Attack flash was not replayed.
