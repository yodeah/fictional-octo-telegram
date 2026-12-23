---
title: Protect rare finds from one-tap sales
status: open
depends_on: []
priority: 6.7
tokens: 6k
tags: [open-issue, ready]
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
