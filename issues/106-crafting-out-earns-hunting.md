---
title: Crafting out-earns hunting many times over
status: done
depends_on: []
priority: 6.3
tokens: 8k
tags: [done]
source: ideas.md
---
**Goal:** crafting is a fair second income, not one that makes hunting and every price in the game pointless.

## What happens now

Measured 2026-12-23 with `tools/pacing.js`, seed 7, obols held on day 14:

| Player | Obols |
| --- | --- |
| Attentive blade, hunting only | 1.17M |
| Miner who never forges (`--crafts 0`) | 4.87M |
| Hunter who mines but never forges (`--crafts 0`) | 5.83M |
| The same hunter forging 12 pieces a visit | 8.48M |

- **Raw scrap is the bigger leak.** Mining gives one scrap every 6 s whatever the metal, 14,400 a day. Mining rank 8 takes
  about 9 minutes, and Lantern-gold scrap sells at 26, so an idle miner earns 374,000 obols a day at level 1.
- **Forged gear is the second.** Four Lantern-gold scrap and 60 s make a plate that sells for 16,764.

## What to do

1. **Raw scrap.** Lower `SCRAP_SELL` in `idle/src/rules/gear.ts` (.05 today; start near .015) and tune it with the tool.
   Scrap keeps its use for forging and reinforcing. If one piece rounds to 0, round the total of the sale in `sell()`
   (`shop.ts`), not each piece.
2. **Forged gear.** Forged and looted pieces share an item key, and looted gear must keep its price because it is a large
   part of late hunting income. Don't add a mark to the key. Keep a count in the save, `shade.forged?: Record<string, number>`:
   `forgeWork` in `trades.ts` adds to it, and `sell()` sells forged copies first, at about 1.5 times the raw sale value of
   the scrap they took. Whenever copies leave the Pack or are worn, the count can't exceed the copies left.
3. Show the lower price where it applies: the Sell button in `Pack.tsx`, the item page in `ItemView.tsx`, and a line on the
   anvil that forged gear is for wearing, not for selling.
4. Correct the comment above `SCRAP_SELL` and the lines on scrap and forging in `docs/mechanics.md`.

## Watch out for

- The skill curve (ranks reached in minutes) is issue 59. Don't change `skillLevel` here: it would take ranks from saves.
- The Pack sells loot by itself when it is full (`stow` in `farm.ts`); that is always looted gear at full price.
- Older saves have no `forged` count and nothing should break. Don't touch obols a player already has.
- Quests ask for scrap and fish by number, not by price, so they are not affected.

## Done when

- At day 14, seed 7, the mining and crafting profiles hold at most 1.5 times the attentive blade's obols, with `--crafts 0`
  and `--crafts 12`. The attentive blade itself moves by under 5%.
- A looted sword sells at today's price while a forged one beside it sells low. A test covers selling both from one stack.
- A test holds the income ratio with fixed numbers (sale value of a day's scrap against a day's hunting at the same level).

## Tools

Run single profiles side by side, each takes seconds: `node tools/pacing.js --days 14 --brief --profile "miner + smith only, 3"`,
`"crafts instead"` and `"attentive blade"`. Run the full 30-day table once at the end.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Sell scrap, a looted piece and a forged piece once in the preview. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).

## Result

Commit `4fba4b7`, pushed and live on GitHub Pages (run 51408808576, `/idle/` serves `index-DLS4uGA3.js`).

Day 14, seed 7, obols held, the same with `--crafts 0` and `12` unless two figures are shown: attentive blade 1.17M
(unchanged), miner and smith only 0.61M (daily 0.52M), crafts instead of buying 1.57M, every trade 1.57M / 0.91M,
fisher 0.61M / 0.26M. At day 30 the crafting hunter holds 4.55M against the blade's 3.56M.

**Differs from the plan above**

- `SCRAP_SELL` is .006, not .015: at .015 the crafting hunter still held 2.1 times the blade's obols.
- A worn forged copy stays in `shade.forged` and counts as the forged one first. Dropping it on wearing, as written
  above, would let Equip then Remove restore the full price. Undoing a sale also restores the count.
- A forged piece pays at least 1 obol, so a single bronze one can still be sold.

**What to try:** `npm run build && npm run preview` in `idle/`. Forge a piece in Workshop, open it in Pack and compare
its Sell price with a looted one; wear it, take it off and check the price stays low.

**Checked:** `npm test` (273 pass; the only edit after that run was one line of wording on the item page),
`npm run typecheck`, `npm run build`, and the preview at 375x812 and 1280x800: a new shade, a hunt, a Fight Sim bout to
the end, one forged sword, one looted sword and spare scrap sold. The one console error was the built-in browser
refusing to register the service worker.

**Left unchecked or open**

- Undo, reinforcing and enchanting a forged piece are covered by tests only, not clicked through. The new
  Encyclopedia text was not read in the preview.
- Gear forged before this change sells as looted: the save never recorded which it was.
- A level 1 miner who reaches the best metal in minutes still earns about 46,000 a day, several times a level 1
  hunter. That is the skill curve (issue 059).
- Reinforcing looted weapons still multiplies their sale price: queued as issue 118.
