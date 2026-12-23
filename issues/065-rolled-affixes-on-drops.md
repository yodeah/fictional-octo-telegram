---
title: Rolled affixes on drops
status: open
depends_on: []
priority: 1.3
tokens: 30k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** ordinary drops can be special: a Fine or Superb piece with one or two rolled bonuses.

## What happens now

An item is a string key: `type@tier+plus~enchant!sockets` (`item()` in `gear.ts`). Equal keys stack in `shade.pack` as counts. Rarity frames exist for uniques (`rarityOf`). Drops come from `dropTable` lines with a fixed key and a chance. `docs/items-plan.md` has the rarity bands.

## What to do

1. Extend the key with a suffix for affixes, such as `sword@3%a2d3`: up to two pairs of a letter and a step from 1 to 5. Ten affixes: damage, accuracy, critical, life, armor, evasion, obols, XP, mending, and one for each style against another. Weapons take the first group, shields, armor and hats the second.
2. Write the parser first, with tests for every existing key form, all combinations and bad input. Then `affixesOf(key)`.
3. One function `affixBonus(loadout)` adds them up; `combatant` and `fighterFrom` both use it.
4. Rolls happen in `stow`, when a common piece drops: 15% Fine (one), 3% Superb (two), steps weighted to low ones. Use a seed from `hash(seed:affix:kills)` so the other random numbers stay the same.
5. Item page, Pack cards and comparison show the lines. Frames: Fine green, Superb teal, not the colors of the uniques.
6. Pack size: affixed pieces don't stack. Salvage and "sell spares" (`salvage.ts`) keep Superb and anything better than what is worn, and take the rest.
7. Do it in three commits: keys and rules, drops and economy, screens.

## Watch out for

- Every place that builds or splits keys by hand: search for `@`, `split`, `replace(` and `endsWith` in `rules/`, `ui/` and `tools/`.
- Reinforcing and enchanting must keep the suffix (`withPlus` and the enchant helper).
- Quests that take a plain piece should accept an affixed one only when asked.
- `value`: +25% for each affix, or the shops flood with obols. Check `tools/pacing.js`.
- The Pack fills quicker: with 24 h away, how many pieces drop? Measure before choosing the rates.

## Done when

- Old saves load unchanged, no affixed item is lost in any trade, and the best Superb common piece is at most as good as a Rare unique of the same metal.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Run `node tools/pacing.js --days 30` before and after. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
