---
title: Reinforce shields and armor
status: open
depends_on: []
priority: 3.0
tokens: 10k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** shields and armor can be reinforced at the anvil like weapons, +1 to +9.

## What happens now

`reinforcePlan` in `trades.ts` refuses everything but weapons. The item key grammar in `item()` (`gear.ts`) reads `type@tier+plus`, but returns null for a shield, armor or hat with a plus. Defense comes from `def.defense × armorMul(tier)` in three places:
`combatant` (`combat.ts`), `fighterFrom` (`build.ts`) and `describe` (`gear.ts`).

## What to do

1. Allow `plus` (not enchants or sockets) on shields and armor in `item()` and put `plus` on their `Item` types. Hats stay as they are.
2. Add `defenseOf(item)` in `gear.ts` = `def.defense × armorMul(tier) × (1 + .04 × plus)` and use it in all three places. A codex gains spell damage instead: +3% of its bonus a step through `offhandSpell`.
3. `withPlus`, `itemName`, `value` and `sellPrice` handle the plus as they do for weapons. `salvageable` in `salvage.ts` must refuse reinforced pieces.
4. `reinforce` looks in the weapon and secondary slots only: add `shield` and `armor`. Same cost (2 × level in scrap of its metal), same rank rule and same chance to break.
5. The Reinforce list in `Workshop.tsx` shows all three kinds, grouped.
6. Tests: key round trips, old keys unchanged, defense at +9 is 1.36×, a broken armor leaves the slot empty.

## Watch out for

- Search for code that splits keys by hand (`@`, `endsWith`, `startsWith`, `replace(/@\d$/`): the Pack, `seen.ts`, `pacing.js`, item art and `sampleShade`.
- Reinforced armor makes hunts safer and raises scrap demand. Issue 106 is about crafting paying too much: `value` with a plus must not make reinforcing and selling profitable. Add a test for that.
- An older build can't read the new keys. That is fine for one device; the save code only travels forward.

## Done when

- Armor and shield can be taken to +9, the numbers show on the item page, on the hunt and in the arena, and a full save round trip keeps them.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Run `node tools/pacing.js --days 30` before and after and put both tables' level columns in the commit message. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
