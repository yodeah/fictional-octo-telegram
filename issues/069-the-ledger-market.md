---
title: The Ledger market
status: open
depends_on: []
priority: 0.6
tokens: 70k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** the Ledger: a market with buy and sell orders, kept alive by bot traders.

## What happens now

Nothing exists. Plan §9 in `docs/idle-rpg-plan.md` settles the rules: 8 open orders, 7 days, price then time, trades at the resting order's price, 3% toll, a price band of ½× to 2× the guide price, settlement to the Vault, and a worked example with exact numbers. `docs/next-stages.md` stage 6 has an older prompt. Selling today means the
Sutler at 40% of `value` (`sellPrice`), or 5% for scrap.

There is no server, so all other traders are bots. "Player market" in the old text means the bot world until version 2.

## What to do

Five commits:

1. **The book.** `idle/src/rules/ledger.ts`: `placeOrder`, `cancelOrder`, `match`. Pure functions on whole numbers. The plan's worked example is the first test (21,680 obols after a toll of 670).
2. **Your side.** Orders lock obols from the Vault or items from the Pack, in `shade.ledger`. Fills arrive in the Vault or a collection box, as the Pack may be full.
3. **Bots.** No stored books for them: `botOrders(key, hour)` gives the resting orders for an item from `hash(world, key, hour)`, around the guide price, more for common goods. A price drifts slowly with a seeded wave. Your order fills against new bot orders hour by hour, also while away (in `catchUp`).
4. **Screens.** A search list with the guide price and your orders, an item page with the book's top five on each side and a week's prices as a line, and Sell from the item page in the Pack.
5. **Economy.** A new profile in `tools/pacing.js` that sells everything on the Ledger. Income may rise by at most 25% over the Sutler.

## Watch out for

- Buying from bots and selling to them must never make a profit without risk. The bots' buy prices stay under their sell prices by at least the toll plus 5%. Test with a trader that only does this for 30 days.
- Bots buy a limited number an hour by item, or one overnight mine (issue 106) becomes a fortune.
- Uniques: at most a few on offer, at 3–5× their value, and none that must be earned (quests, Slayer, trophies).
- Reloading must not re-roll: everything comes from the hour and the world's seed.
- Bloodmarked shades can sell but not use the Vault for deposits; see the plan.

## Done when

- The worked example and the no-free-profit test pass, orders fill while away, and the screens work at 375x812.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
