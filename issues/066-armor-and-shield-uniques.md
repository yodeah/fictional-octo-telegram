---
title: Armor and shield uniques
status: open
depends_on: []
priority: 1.2
tokens: 25k
tags: [open-issue, ready]
source: ideas.md
---
**Goal:** named shields and armor, so uniques fill every slot.

## What happens now

130 uniques cover weapons, hats and relics. Shields and armor have none, because the arena needs each key in its own tables: `shields` and `armors` in `engine/data.js` (defense, mobility, taken) and a drawing in `sprites.js` (`armorLooks`, `shield()`). Weapons avoid this with `def.base`: `simWeapon` sends the base type and `weaponLook` carries the look.

## What to do

1. Do the same for armor and shields: `base` on `ArmorDef` and `ShieldDef`, and `fighterFrom` sends `armor: def.base ?? type` plus `armorLook` and `shieldLook`. The extra defense goes through `stats.armor` and `stats.shield`, which are already numbers. Then `data.js` needs no entries.
2. Eight pieces to start: four armors (one per style and a light melee one), three shields and a codex. For each: name, lore, metal, rarity, source and numbers within the bands of `docs/items-plan.md` (Rare about two metals above common).
3. Drawings: start from the base look and change palette, trim and one clear shape (a face on the shield, a bone collar). `armorLooks` entries can call the base's functions.
4. Add both looks to `specOf` in `render.js` and to the cache key.
5. Item art for each through the existing path in `ItemArt`.
6. Signatures are for weapons. Give these none in the first version.

## Watch out for

- `rarityOf`, `stow`, `salvageable`, `sellPrice`, the sutlers' stock and `describe` treat uniques by type; check each for armor and shields.
- The codex is a shield with spell damage and has its own drawing in `offhand`.
- `dropTable` odds are per enemy: `uniqueDrops(e.id)` adds lines, so nothing else changes.

## Done when

- Each piece drops in a seeded test, looks different from its base at phone size, and `tests/uniques.test.ts` covers the bands for the new slots.

## Checks

In `idle/`: `npm test`, `npm run typecheck`, `npm run build`, then `npm run preview` at 375x812 and 1280x800 with no
console errors. Update `docs/mechanics.md` and the Encyclopedia. Then follow the commit, changelog and deploy rules in [AGENTS.md](../AGENTS.md) and remove
this idea's row from [ideas.md](../ideas.md).
