# Items for 90 days

The item ladder a combat-focused player climbs in their first 90 days, and the 30 named uniques
added on 2026-12-03. Numbers are checked against `idle/src/rules/gear.ts`, `uniques.ts`,
`masterworks.ts`, `errands.ts` and `slayer.ts`; the code wins when they disagree.

## The 90-day curve

From `node tools/pacing.js` (seed 7) for a blade who visits three times a day. Other builds are
within a few days, except single-stat and weekend players, who run about twice as slow.

| Day | Level | Zone | Common metal in reach | What the player is hunting for |
| --- | --- | --- | --- | --- |
| 1 | 1–15 | Drowned Temple | Bronze, Iron | First drops, the story, Mining and Smithing |
| 4–5 | 25 | Temple | Grave-steel | Centurion's crest, Eagle, Roll Call quest |
| 6–7 | 30–35 | Molten Forge | Obsidian | Censer, Slagborn maul, Foundry mask |
| 13–15 | 45–50 | Forge | Ember-forged | Hollow needle, Ferryman's Wages, Bellows crossbow |
| 18–25 | 50–60 | Forge → Elysian Garden | Ember-forged, Styx | Slag-sight, Banshee's veil, Hawk-eye visor, Rimeheart |
| 30 | ~63 | Garden | Styx-tempered | Headsman's crescent, Cage helm, Stormcaller's rod |
| 50 | ~75 | Garden | Nightglass | Eye of the Storm, Charon's Due, Broken chain link |
| 80–90 | 85–93 | Garden | Lantern-gold | Reaper's Last Harvest, Victor's laurel, Lanternbearer's greatsword, Shard of the living sky |

About 2,400 kills a day (roughly 100 an hour of hunting), so a 1-in-1,000 drop takes about ten
hours on that enemy, and a 1-in-8,000 legendary about three to four days of hunting it.

## Rarity

| Rarity | Frame | What it is | Weapon damage over its base |
| --- | --- | --- | --- |
| Common | none | Sutler and Workshop gear in eight metals | — |
| Rare | blue | Older quest and Slayer weapons, socketed weapons, the Ferry Bell and the hood, new rare uniques | +7% to +20% |
| Epic | purple | +5 and +6 charms, three-socket weapons, epic uniques | +12% to +25% |
| Legendary | gold | Pit Champion gear, legendary uniques | +20% to +30% |

A unique comes in a fixed metal, about the metal of the zone it drops in, and can be reinforced to
+9 like any weapon. A Rare unique is worth about two metals of common gear, so it carries a player
through its zone; an Epic about three; a Legendary is the best piece in its slot when it appears.
Uniques that teach the Workshop (the vitis, Stormcaller's rod and Charon's Due) can later be forged
in better metals for 8 scrap. Relics raise 5 to 15 stat points across two to five stats, against
2 to 6 points on one stat for a common charm.

## The 30 uniques

Weapons swing exactly like their base weapon (same timing and arena moves) and draw their own art.
Magic weapons cast spells; their numbers are Magic attack and spell damage.

| # | Item | Slot | Rarity | Metal | Stats | Source | Day |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Reaver's bonesaw | weapon (axe) | Rare | Bronze | 21 dmg (axe 19) | Shade Reaver, 1 in 800 | 1–3 |
| 2 | Grave obol | relic | Rare | — | +1 to all five stats | The Unpaid Toll: level 8, 20 bronze scrap | 1–3 |
| 3 | Ribcage bow | weapon (bow) | Rare | Iron | 14 dmg (bow 12) | Bone Archer, 1 in 1,000 | 2–4 |
| 4 | Fletcher's finger bone | relic | Rare | — | +3 Ranged, +2 Attack; needs Ranged 10 | Bone Archer, 1 in 2,500 | 2–5 |
| 5 | Tidecaller harpoon | weapon (trident) | Rare | Iron | 16 dmg (trident 14) | Mire Lurker (Slayer 3), 1 in 700 | 3–5 |
| 6 | Eagle of the Drowned Legion | weapon (spear) | Epic | Iron | 17 dmg (spear 14) | Drowned Legionary, 1 in 2,500 | 3–6 |
| 7 | Drowned centurion's crest | head | Rare | Grave-steel | melee +5%, 6 def, −2% evasion | Drowned Centurion, 1 in 1,500 | 4–7 |
| 8 | Centurion's vitis | weapon (mace) | Rare | Grave-steel | 17 dmg (mace 15); teaches its pattern | The Last Roll Call: level 22, 15 iron scrap, a bronze spear | 4–6 |
| 9 | Eelskin cord | relic | Rare | — | +3 Defence, +2 Ranged; needs Defence 12 | Masterwork: Fishing 3, Smithing 3, 15 grave eel, 10 grave-steel scrap, 600 obols | 4–8 |
| 10 | Pyre-priest's censer | weapon (staff) | Rare | Obsidian | +6 Magic attack, +14% spell damage; needs Magic 25 | Ember Cultist, 1 in 1,200 | 6–10 |
| 11 | Heart of the Last Ember | relic | Epic | — | +4 Magic, +2 Attack; needs Magic 30 | Ember Cultist, 1 in 4,000 | 6–12 |
| 12 | Foundry mask | head | Rare | Obsidian | melee +3%, 9 def, −4% evasion | Masterwork: Smithing 4, 20 obsidian shards, 4 cooked tier-3 fish, 1,200 obols | 6–10 |
| 13 | Slagborn maul | weapon (maul) | Epic | Obsidian | 37 dmg (maul 31) | Forge Thrall, 1 in 2,500 | 7–12 |
| 14 | Hollow needle | weapon (rapier) | Rare | Obsidian | 13 dmg (rapier 11) | Hollow Duelist, 1 in 1,200 | 12–16 |
| 15 | Ferryman's silver | relic | Epic | — | +2 Attack, Strength, Defence; needs Defence 30 | The Ferryman's Wages: level 45, 20 obsidian shards, an iron war maul | 13–16 |
| 16 | Bellows crossbow | weapon (heavy crossbow) | Epic | Ember-forged | 36 dmg (heavy crossbow 31) | Masterwork: Smithing 6, 30 ember slag, 6 essence, 4,000 obols | 13–20 |
| 17 | Slag-sight crossbow | weapon (crossbow) | Rare | Ember-forged | 26 dmg (crossbow 23) | Slag Marksman, 1 in 1,200 | 18–22 |
| 18 | Banshee's veil | head | Epic | Ember-forged | magic +7%, 1 def, +5% evasion | Pale Banshee (Slayer 10), 1 in 1,200 | 20–25 |
| 19 | Hawk-eye visor | head | Rare | Ember-forged | ranged +6%, 3 def, +5% evasion | Gaoler: Slayer 10, 60 points | 18–25 |
| 20 | Rimeheart staff | weapon (staff) | Epic | Ember-forged | +4 Magic attack, +22% spell damage; needs Magic 45 | Frost Revenant, 1 in 2,500 | 22–30 |
| 21 | Broken chain link | relic | Epic | — | +4 Strength, +3 Defence; needs Strength 40 | Gaoler: Slayer 14, 120 points | 30–50 |
| 22 | Headsman's crescent | weapon (glaive) | Epic | Styx-tempered | 27 dmg (glaive 23) | Grave Warden, 1 in 2,500 | 28–35 |
| 23 | Gaoler's cage helm | head | Epic | Styx-tempered | melee +3%, 11 def, −5% evasion | Chained Gaoler (Slayer 14), 1 in 1,500 | 35–50 |
| 24 | Stormcaller's rod | weapon (staff) | Epic | Styx-tempered | +10 Magic attack, +20% spell damage; needs Magic 55; teaches its pattern | The Storm Above the Garden: level 62, Magic 55, 20 ember slag, an obsidian staff | 28–35 |
| 25 | Eye of the Storm | relic | Legendary | — | +5 Magic, +3 Attack, +2 Defence; needs Magic 60 | Storm Wraith, 1 in 10,000 | 45–70 |
| 26 | Reaper's Last Harvest | weapon (falx) | Legendary | Nightglass | 32 dmg (falx 26) | Garden Reaper, 1 in 8,000 | 65–90 |
| 27 | Charon's Due | weapon (longbow) | Legendary | Nightglass | 25 dmg (longbow 20); teaches its pattern | Charon's Due: level 75, Slayer 10, 25 Styx silt, 15 essence, an ember glaive | 50–60 |
| 28 | Lanternbearer's greatsword | weapon (greatsword) | Legendary | Lantern-gold | 32 dmg (greatsword 26) | Masterwork: Smithing 8, Slayer 12, 40 lantern-gold flakes, 20 essence, a ruby, 25,000 obols | 80–90 |
| 29 | Victor's laurel | head | Legendary | Lantern-gold | melee +8%, 3 def, +4% evasion | Pit Champion or Pit Champion Archer, 1 in 3,000 | 80–90 |
| 30 | Shard of the living sky | relic | Legendary | — | +3 to all five stats | A Glimpse of the Living Sky: level 85, 30 nightglass slivers, 25 essence, a Styx falx, a sapphire | 80–90 |

By source: 18 drops, 4 masterworks, 6 quests (three pay a relic, three a weapon that teaches its
pattern), 2 Slayer wares. By zone: 9 Temple, 10 Forge, 11 Garden. By rarity: 13 Rare, 11 Epic,
6 Legendary. Blades get 13 pieces, shooters 6 and casters 6, and the obol, silver and sky relics
suit any build.

## Balance checks

- Weapon damage gains stay inside their rarity band (`tests/uniques.test.ts`).
- No relic adds more than 15 stat points. The Shard of the living sky (+15) is the cap; a +6
  Champion charm is 6 on one stat.
- Nothing here changes XP, obols per kill or Sutler stock, so `tools/pacing.js` is unchanged: the
  uniques make a run faster where they drop, they don't move the level curve.
- Arena bouts take a unique weapon's extra damage as power, like the older quest weapons, so
  `tests/arena-balance.test.ts` (common weapons) is unaffected.

## Signatures

Each unique weapon also has a signature effect, listed with its numbers in `docs/mechanics.md`
(Signature effects). It adds 4% to 16% XP an hour on hunts and wins about 55–69% of an arena mirror
against the same shade without it (`tools/signatures.ts`).

## Later

- A hundred more uniques, all enemy drops, were added on 2026-12-11: `docs/items-100.md`.

- Set bonuses for relic and unique pairs are in `ideas.md`.
- Armor and shield uniques need entries in `engine/data.js` and their own drawing; none yet.
