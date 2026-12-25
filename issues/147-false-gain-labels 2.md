---
title: Show the real gain of gear on a risky hunt
status: done
depends_on: []
priority: 15.0
tokens: 2k
tags: [done]
source: tasks.md
---
**Goal:** the "kills/hr" figure on a shop or Pack item is always a true number.

## What happens now

While the current hunt is risky, every item that would make it safe reads "+100% kills/hr". `killsGain()` in
`idle/src/ui/ItemView.tsx` returns a flat 100 when `comparison.current.dangerous`.

Seen at the Garden Sutler with a level 70 war maul shade on the Frost Revenant (75% of its life a kill): 35 items carried the
label, from the falx to the leather armor. The formula gives these real changes for the same swaps:

| Item (Grave-steel) | Label | Kills an hour | XP an hour |
| --- | --- | --- | --- |
| Falx | +100% | +7% | −15% |
| Tideguard coat | +100% | +6% | −15% |
| Cinder mantle | +100% | +3% | −17% |
| Sunscale harness | +100% | +1% | −19% |

XP falls because a safe hunt loses the 25% risk bonus. A player who buys on that label pays to earn less.

## What to do

1. Let the comparison return the real percentage and, apart from it, whether the item turns a risky hunt safe. `bestSwap()`
   in `idle/src/rules/farm.ts` already returns `gain` and `madeSafe` in that form.
2. When it turns the hunt safe, say so first: "Makes this hunt safe · +7% kills/hr". Use the same wording in the shop rows,
   the try-on panel in `Pack.tsx` and `suggestions()`, which now reads "Makes this hunt viable".
3. Mention the lost bonus once near the list, not on each row: a safe hunt no longer pays the extra 25%.
4. Sort suggestions by safe first, then by the real rate.

## Watch out for

- The item page prints "Too dangerous → 92 kills/hr", yet risky hunts can be hunted. Show the current rate and mark it risky.
- With no hunt running, `huntComparison()` measures against the first enemy in the location. The text says "your hunt" there
  too: name the enemy instead.
- The gains are memoized by a key in `Sutler` and `Pack`. Keep the hunt and its food in it.
- An item that is still risky after the swap must not claim safety.

## Done when

- No label reads +100% unless the kills an hour really double.
- Tests cover safe to safe, risky to safe, risky to risky and no hunt, with the numbers taken from `shadeHunt`.
- The shop row, the try-on panel, the suggestion and the item page agree on the same item.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Hunt an enemy marked Risky, open the Sutler and compare a row with its item page. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove this
idea's row from [ideas.md](../ideas.md).

## Result

Commit `3ce1c57`, pushed and deployed; the live `/idle/` page serves the same bundle as the local build.

The rules moved to `idle/src/rules/gearGain.ts`. Labels show the real change in kills an hour, "Makes this hunt
safe" first where it applies, and the enemy's name while no hunt runs. A swap that stays risky shows its gain and
claims no safety. Item pages mark risky rates "(risky)".

**Try:** `npm run build && npm run preview` in `idle/`. Hunt an enemy marked risky, open the Sutler, and compare a
row with its item page, then **Try on** an item from the Pack.

**Checked:** 306 tests, typecheck and build. In the preview at 375x812 and 1280x800 with prepared saves: rows,
suggestions, Try on and item pages agreed on the items compared, on a risky hunt, with no hunt and on a hunt that
stays risky; labels updated after wearing a falx made the hunt safe. One Fight Sim bout ran to the end with no
console errors.

**Unchecked:** a real phone; the live site beyond its bundle; labels changing under an open Sutler after a level-up,
fall or change of food (only the memo key is tested); dragging gear onto the figure; "Makes this hunt risky" on
screen (tested in rules only).
