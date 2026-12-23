---
title: Protect rare finds from one-tap sales
status: done
depends_on: []
priority: 6.7
tokens: 6k
tags: [done]
source: ideas.md
---
**Goal:** nothing valuable leaves the Pack by accident, and clearing out junk takes a few taps.

## What happens now

Seen 2026-12-23 on a phone: one tap on Sell got rid of a Rare unique (Reaver's bonesaw) for 60 obols, with no question,
message or undo. The button sits right under "As secondary". "Sell all scrap" offers 476 bronze scrap for 0 obols,
because `sellPrice` rounds each piece down. Fifteen spare bronze plates take fifteen taps.

## What to do

1. **Undo.** Let the toast in `Grind.tsx` (`say`, `toast`) carry one optional action. Every sale in `Pack.tsx` and
   `ItemView.tsx` says "Sold 3 × Bronze plate for 204 obols" with **Undo** for 6 s. Undo runs through `game.act`: put the
   items back and take the obols out. If the obols are spent or the Pack is full, refuse and say why.
2. **Ask first** before selling anything `rarityOf(key)` gives a rarity to: "Sell Reaver's bonesaw, a Rare unique, for 60 obols?"
3. **Lock.** Add `shade.locked?: string[]` to the save and a Lock button on the item page. Locked keys are left out of Sell,
   Sell spares, Sell all scrap and Salvage, show a small lock in the Pack, and `sell()` and `salvageable()` refuse them.
4. **Stacks.** With more than one copy, offer "Sell spares · N", which leaves one. Above the list, add one
   "Sell all spares" button that uses `spares(shade)` from `salvage.ts`, next to the salvage button that uses the same list.
5. **Rounding.** Work out the price of a sale from its total, so 476 bronze scrap is worth something. Disable a sale worth 0.

## Watch out for

- `salvageable` already leaves out uniques, champion, reinforced, enchanted and socketed weapons. Sell spares must too.
- Reinforcing or enchanting changes an item's key. Carry the lock over (`trades.ts`, `enchant.ts`).
- If issue 106 is done, forged copies have their own lower price. Undo must restore that count as well.
- On a phone the actions sit in a 105 px column (`.item-grid .item-actions` in `style.css`). Leave a gap before Sell.

## Done when

- Selling the bonesaw asks first, and Undo gives it back and takes the 60 obols.
- A locked item can't be sold or salvaged by any button, or by automatic salvage of new loot.
- Fifteen plates become one in one tap. No button offers a sale for 0 obols.
- Tests cover lock, undo (including with too few obols), sell spares and rounding.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Sell, undo and lock at both sizes. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).

## Result

Commit `9e7e1ab`, deployed to GitHub Pages; the live `/idle/` page serves the new build.

**Try:** in the Pack, sell something and tap **Undo**; sell a unique and answer the question; open an item's page and
tap **Lock**; use **Sell spares** on a stack or **Sell all spares** above the list. Locally:
`npm run build && npm run preview` in `idle/`.

**Choices made:** the number on "Sell spares" and "Sell all spares" is the obols, as on "Sell". A lock is per item key,
so every copy of that item in that metal is locked. A sale is rounded down once on its total, which also lifts low-tier
scrap and fish a little (pacing tool: 90-day obols up by about 3% at most, levels unchanged).

**Left unchecked:**

- Tried in the desktop browser at 375x812 and 1280x800, not on a real phone. The sale question was answered by a
  stub, so the system dialog itself was not seen.
- Undo with too few obols is covered by a test only. Any later message replaces the Undo message, so buying something
  within the 6 s removes the button.
- Delivery quests and masterwork crafting can still use up a locked item: neither is a sale or salvage.
- The preview console showed "An unknown error occurred when fetching the script" when registering the service worker;
  `sw.js` answers 200 and neither it nor its registration changed here. The live page's console was not checked.
- Issue 106 (forged copies with their own price) is not done, so Undo restores counts only.
