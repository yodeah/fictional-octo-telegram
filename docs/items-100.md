# 100 new uniques: plan and progress

Started 2026-12-11 on `claude/idle-rpg-6210f4`. This file is the handoff: an agent that picks the work
up reads it first, checks the boxes against the code and carries on from the first open step.
`docs/items-plan.md` describes the first 30 uniques and the rarity bands these follow.

## Shape of the batch

All 100 are named uniques (`rules/uniques.ts`) dropped by the existing 19 enemies, so they use the
existing drop, Pack, rarity-frame, Encyclopedia and item-page paths. No new systems.

| Slot | Count | Numbers in | Also needs |
| --- | --- | --- | --- |
| Relic (charm slot) | 40 | `gear.ts` `relics` | inventory art |
| Helm (head slot) | 30 | `gear.ts` `helms`, `unique: true` | inventory art, `hats[type]` in `engine/sprites.js` |
| Weapon | 30 | `gear.ts` `weapons` with `base` | inventory art, `questGear[type]` in `sprites.js`, a signature in `rules/signatures.ts` |

Inventory art is generated: `idle/tools/item-art.mjs` writes one SVG per item and renders them to
384 px JPGs in `idle/src/ui/art/items/<type>.jpg` (relics `relic.<id>.jpg`) with headless Chrome.

## Balance bands (checked by `tests/uniques.test.ts`)

- Weapons: damage over the base weapon, Rare 1.07–1.2, Epic 1.12–1.25, Legendary 1.2–1.3. Same
  windup, recovery and hands as the base. Magic weapons: Magic attack + spell damage, below the
  Rimeheart/Stormcaller line for their tier.
- Signatures reuse the sim kinds that exist; `tests/signatures.test.ts` keeps hunt gain 3–18% and arena
  mirror wins 50–75%.
- Relics: Temple 3–6 points, Forge 5–9, Garden 8–13 (Legendary up to 13). The 15-point Shard of the
  living sky stays the cap. The wear requirement rises with the points.
- Helms: style power 1.02–1.10, never past the Victor's laurel's 1.08 power and 3 defence at once at
  Legendary; defence and evasion trade against each other.
- Drop chances: Rare 1/600–1/1,800, Epic 1/1,500–1/3,500, Legendary 1/6,000–1/12,000.

## Roster

Key is `type@metal` (relics have no metal). Stats are at that metal. Enemy ids are from `rules/enemies.ts`.

**After the balance pass the code differs from these tables in three ways; `rules/uniques.ts`,
`gear.ts` and `signatures.ts` win:** every drop chance below is ×3 for Rare and Epic and ×2 for
Legendary; the Snowdrop in glass is +4 Magic, +2 Attack, +1 Ranged and the Storm-glass bead +3 Ranged,
+2 Magic, +2 Attack (Rare relics stop at 7 points); and four signatures changed kind or shape in
tuning: Husk-breaker burns on any clean hit (20%), Lychgate greatsword burns with grave-fire that
heals (32%, half back), Dawnstring is a rattle chain (12% a shot up to 60%), Tribune’s spatha beats
every second hit for 12%.

### Weapons (30)

| # | Key | Name | Base | Rarity | Damage (base) | Drops from, chance | Signature |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W1 | flotsam@1 | Flotsam cudgel | mace | Rare | 17 (15) | shade 1/600 | rattle |
| W2 | spatha@1 | Brine-eaten spatha | sword | Rare | 15 (13) | reaver 1/900 | bleed |
| W3 | knucklebone@2 | Knucklebone sling | sling | Rare | 14 (12) | archer 1/1200 | rattle |
| W4 | leister@2 | Eel-catcher’s leister | trident | Rare | 16 (14) | lurker 1/900 | undertow |
| W5 | barnacle@2 | Barnacle hammer | hammer | Rare | 18 (16) | legionary 1/1500 | cadence |
| W6 | tribune@3 | Tribune’s spatha | sword | Epic | 16 (13) | centurion 1/2500 | cadence |
| W7 | scourge@3 | Scourge of the Drowned | flail | Rare | 19 (17) | centurion 1/1400 | bleed |
| W8 | pyretongue@4 | Pyre-tongue staff | staff | Rare | +5 atk, +13% | cultist 1/1300 | burn |
| W9 | huskbreaker@4 | Husk-breaker | hammer | Rare | 19 (16) | husk 1/1000 | burn (heavy) |
| W10 | kilnaxe@4 | Kiln axe | axe | Rare | 22 (19) | husk 1/1200 | rattle |
| W11 | chainhook@4 | Chain-hook flail | flail | Epic | 20 (17) | thrall 1/2200 | undertow |
| W12 | anviltongue@4 | Anvil-tongue greatsword | greatsword | Rare | 30 (26) | thrall 1/1500 | burn |
| W13 | wisp@4 | Smoke-wisp rapier | rapier | Rare | 12 (11) | duelist 1/1300 | smoke |
| W14 | twinfang@5 | Twin-fang katar | katar | Epic | 13 (11) | duelist 1/2500 | whistle |
| W15 | sootbow@5 | Soot-fletched longbow | longbow | Rare | 23 (20) | marksman 1/1500 | clearSight |
| W16 | cindersling@5 | Cinder sling | sling | Rare | 14 (12) | marksman 1/1100 | burn |
| W17 | keening@5 | Keening wand | staff | Epic | +7 atk, +18% | banshee 1/2200 | smoke |
| W18 | wintergrove@5 | Winter-grove spear | spear | Epic | 17 (14) | revenant 1/2600 | chill |
| W19 | hoarfrost@6 | Hoarfrost bow | bow | Rare | 14 (12) | revenant 1/1600 | chill |
| W20 | mattock@6 | Gravedigger’s mattock | hammer | Epic | 20 (16) | warden 1/2600 | cadence |
| W21 | lychgate@6 | Lychgate greatsword | greatsword | Epic | 31 (26) | warden 1/2800 | reap |
| W22 | turnkey@6 | Turnkey’s flail | flail | Epic | 21 (17) | gaoler 1/1800 | toll |
| W23 | shackle@6 | Shackle crossbow | crossbow | Rare | 26 (23) | gaoler 1/1500 | toll |
| W24 | thunderhead@7 | Thunderhead staff | staff | Epic | +9 atk, +22% | wraith 1/3000 | arc |
| W25 | squall@7 | Squall longbow | longbow | Epic | 24 (20) | wraith 1/3000 | arc |
| W26 | gleaner@7 | Gleaner’s sickle | katar | Epic | 13 (11) | reaper 1/3000 | reap |
| W27 | orchard@7 | Orchard-keeper’s glaive | glaive | Epic | 28 (23) | reaper 1/3500 | bleed |
| W28 | sanddrinker@8 | Sand-drinker | sword | Legendary | 16 (13) | murmillo 1/6000 | reap |
| W29 | dawnstring@8 | Dawnstring | bow | Legendary | 15 (12) | sagittarius 1/6000 | whistle |
| W30 | brokenstair@8 | Maul of the Broken Stair | maul | Legendary | 39 (31) | murmillo 1/8000 | burn (heavy) |

### Helms (30)

| # | Key | Name | Style | Rarity | Power / def / evasion | Drops from, chance |
| --- | --- | --- | --- | --- | --- | --- |
| H1 | kelphood@1 | Kelp-wrapped hood | magic | Rare | 1.03 / 1 / +3% | shade 1/700 |
| H2 | boarhelm@1 | Reaver’s boar helm | melee | Rare | 1.04 / 4 / −1% | reaver 1/900 |
| H3 | bonehood@2 | Bone-archer’s hood | ranged | Rare | 1.04 / 2 / +4% | archer 1/1200 |
| H4 | reedmask@2 | Mire-reed mask | ranged | Rare | 1.03 / 3 / +4% | lurker 1/1000 |
| H5 | barnaclegalea@2 | Barnacled galea | melee | Rare | 1.02 / 7 / −3% | legionary 1/1400 |
| H6 | optio@3 | Optio’s plumed helm | melee | Epic | 1.06 / 7 / −2% | centurion 1/2600 |
| H7 | coralmitre@3 | Augur’s coral mitre | magic | Rare | 1.05 / 1 / +3% | centurion 1/1600 |
| H8 | pyremitre@4 | Pyre-priest’s mitre | magic | Rare | 1.05 / 1 / +3% | cultist 1/1300 |
| H9 | cindercrown@4 | Cinder crown | magic | Epic | 1.07 / 0 / +3% | cultist 1/2600 |
| H10 | huskface@4 | Husk-face helm | melee | Rare | 1.02 / 9 / −3% | husk 1/1100 |
| H11 | embervisor@4 | Ember-eyed visor | ranged | Rare | 1.04 / 4 / +3% | husk 1/1300 |
| H12 | bellowsmask@4 | Bellows mask | melee | Rare | 1.04 / 7 / −3% | thrall 1/1300 |
| H13 | forgemaster@5 | Forgemaster’s horned helm | melee | Epic | 1.06 / 8 / −3% | thrall 1/2800 |
| H14 | halfmask@4 | Duelist’s half-mask | melee | Rare | 1.05 / 2 / +5% | duelist 1/1300 |
| H15 | goggles@5 | Soot-glass goggles | ranged | Rare | 1.05 / 3 / +4% | marksman 1/1400 |
| H16 | smokehood@5 | Smoke-hunter’s hood | ranged | Epic | 1.07 / 2 / +6% | marksman 1/2800 |
| H17 | lacecrown@5 | Mourner’s lace crown | magic | Rare | 1.06 / 1 / +4% | banshee 1/1300 |
| H18 | frostcrown@6 | Frost-rimmed crown | magic | Epic | 1.08 / 2 / +4% | revenant 1/2800 |
| H19 | rimehelm@6 | Rime-crusted helm | melee | Rare | 1.03 / 9 / −2% | revenant 1/1600 |
| H20 | wardenhood@6 | Warden’s iron hood | melee | Epic | 1.04 / 11 / −4% | warden 1/2800 |
| H21 | headsmanhood@6 | Executioner’s hood | melee | Rare | 1.06 / 5 / −1% | warden 1/1600 |
| H22 | ringhelm@6 | Turnkey’s ring helm | melee | Rare | 1.02 / 10 / −4% | gaoler 1/1600 |
| H23 | belltower@7 | Bell-tower helm | melee | Epic | 1.05 / 12 / −5% | gaoler 1/3000 |
| H24 | stormcirclet@7 | Storm-crowned circlet | magic | Epic | 1.09 / 2 / +5% | wraith 1/3000 |
| H25 | thunderveil@7 | Thunder veil | ranged | Epic | 1.08 / 3 / +6% | wraith 1/3200 |
| H26 | harvestmask@7 | Harvest mask | ranged | Rare | 1.06 / 3 / +5% | reaper 1/1800 |
| H27 | reapercowl@7 | Reaper’s cowl | magic | Epic | 1.08 / 3 / +5% | reaper 1/3200 |
| H28 | championfin@8 | Champion’s fin helm | melee | Legendary | 1.07 / 9 / −2% | murmillo 1/7000 |
| H29 | sunvisor@8 | Sun-archer’s visor | ranged | Legendary | 1.09 / 4 / +6% | sagittarius 1/7000 |
| H30 | oracle@8 | Crown of the last oracle | magic | Legendary | 1.10 / 2 / +5% | wraith 1/9000 |

### Relics (40)

| # | Key | Name | Rarity | Bonus | Needs | Drops from, chance |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | relic.button | Drowned man’s button | Rare | +1 Attack, Defence, Ranged | Defence 1 | shade 1/800 |
| R2 | relic.salttooth | Salt-crusted tooth | Rare | +2 Strength, +1 Attack | Strength 5 | shade 1/1000 |
| R3 | relic.knuckle | Reaver’s knuckle | Rare | +2 Strength, +2 Attack | Strength 8 | reaver 1/1200 |
| R4 | relic.armring | Bloodied arm-ring | Rare | +2 Strength, +2 Defence | Strength 10 | reaver 1/1500 |
| R5 | relic.arrowhead | Arrowhead necklace | Rare | +2 Ranged, +1 Attack, +1 Defence | Ranged 8 | archer 1/1300 |
| R6 | relic.bonewhistle | Bone whistle | Rare | +3 Ranged, +1 Defence | Ranged 12 | archer 1/1800 |
| R7 | relic.pearl | Mire pearl | Rare | +2 Magic, +2 Defence | Magic 8 | lurker 1/1200 |
| R8 | relic.bognail | Bog-iron nail | Rare | +3 Defence, +1 Strength | Defence 10 | lurker 1/1500 |
| R9 | relic.phalera | Legion phalera | Rare | +3 Defence, +2 Attack | Defence 15 | legionary 1/1800 |
| R10 | relic.diploma | Discharge tablet | Rare | +2 Attack, +1 Strength, Defence, Ranged | Defence 12 | legionary 1/1600 |
| R11 | relic.torque | Centurion’s torque | Epic | +3 Strength, +2 Attack, +1 Defence | Strength 20 | centurion 1/3000 |
| R12 | relic.votive | Votive lamp | Rare | +3 Magic, +2 Attack | Magic 18 | centurion 1/1800 |
| R13 | relic.rosary | Ash-bead rosary | Rare | +3 Magic, +2 Defence | Magic 25 | cultist 1/1500 |
| R14 | relic.pyreash | Vial of pyre ash | Rare | +4 Magic, +1 Ranged | Magic 28 | cultist 1/1800 |
| R15 | relic.braziekey | Brazier key | Epic | +2 Magic, +1 to the other four | Magic 30 | cultist 1/3000 |
| R16 | relic.huskheart | Husk-heart cinder | Epic | +3 Strength, +3 Defence | Strength 30 | husk 1/3000 |
| R17 | relic.kilnbrick | Kiln brick shard | Rare | +4 Defence, +1 Strength | Defence 30 | husk 1/1600 |
| R18 | relic.collar | Thrall’s collar | Epic | +4 Strength, +2 Attack | Strength 35 | thrall 1/3000 |
| R19 | relic.brand | Thrall’s brand | Rare | +3 Strength, +2 Defence, +1 Attack | Strength 32 | thrall 1/1800 |
| R20 | relic.anvilchip | Anvil chip | Rare | +2 Strength, Defence, Attack | Defence 35 | thrall 1/1600 |
| R21 | relic.ribbon | Duelist’s ribbon | Rare | +3 Attack, +2 Ranged | Attack 35 | duelist 1/1500 |
| R22 | relic.mirror | Hollow mirror | Epic | +4 Attack, +2 Defence | Attack 40 | duelist 1/3000 |
| R23 | relic.spentbolt | Spent bolt | Rare | +4 Ranged, +2 Attack | Ranged 40 | marksman 1/1600 |
| R24 | relic.monocle | Slag monocle | Epic | +4 Ranged, +3 Attack | Ranged 45 | marksman 1/3200 |
| R25 | relic.palelock | Lock of pale hair | Epic | +4 Magic, +3 Defence | Magic 45 | banshee 1/3000 |
| R26 | relic.tear | Mourner’s tear | Rare | +3 Magic, +2 Ranged, +2 Attack | Magic 42 | banshee 1/1800 |
| R27 | relic.frozentear | Frozen tear | Epic | +5 Magic, +3 Defence | Magic 55 | revenant 1/3200 |
| R28 | relic.snowdrop | Snowdrop in glass | Rare | +4 Magic, +2 Attack, +2 Ranged | Magic 50 | revenant 1/1800 |
| R29 | relic.keyring | Warden’s ring of keys | Epic | +5 Defence, +3 Strength | Defence 60 | warden 1/3200 |
| R30 | relic.lychnail | Lychgate nail | Rare | +4 Defence, +3 Attack | Defence 58 | warden 1/1800 |
| R31 | relic.gaolwhistle | Gaoler’s whistle | Epic | +4 Attack, +4 Defence | Attack 65 | gaoler 1/3200 |
| R32 | relic.manacle | Rusted manacle | Epic | +5 Strength, +4 Defence | Strength 65 | gaoler 1/3500 |
| R33 | relic.bottled | Bottled lightning | Epic | +6 Magic, +3 Attack | Magic 70 | wraith 1/3500 |
| R34 | relic.stormglass | Storm-glass bead | Rare | +4 Ranged, +3 Magic, +2 Attack | Ranged 65 | wraith 1/1800 |
| R35 | relic.olivepit | Olive stone of Elysium | Epic | +2 to all five stats | Defence 70 | reaper 1/3500 |
| R36 | relic.whetstone | Reaper’s whetstone | Epic | +6 Strength, +4 Attack | Strength 75 | reaper 1/3500 |
| R37 | relic.wristwrap | Champion’s wrist-wrap | Legendary | +5 Strength, +4 Attack, +3 Defence | Strength 85 | murmillo 1/8000 |
| R38 | relic.thumbring | Champion’s thumb ring | Legendary | +6 Ranged, +4 Attack, +2 Defence | Ranged 85 | sagittarius 1/8000 |
| R39 | relic.sparrow | Sparrow’s feather | Legendary | +4 Ranged, +3 Attack, +3 Magic, +2 Defence | Defence 80 | reaper 1/10000 |
| R40 | relic.sunlit | Sunlit coin | Legendary | +3 Attack, Strength, Defence, +2 Ranged, Magic | Defence 88 | murmillo 1/10000 |

## Progress

Tick a box in the commit that finishes it. Each step leaves the game playable.

- [x] 1. Numbers: all 100 in `gear.ts` and `uniques.ts` with lore; tests updated (count 130, bands).
- [x] 2. Signatures for the 30 weapons in `rules/signatures.ts`, tuned with `node tools/signatures.ts 64`.
- [x] 3. Arena drawings: 30 `questGear` weapons (flails share `flailOf`) and 30 `hats` in `engine/sprites.js`.
- [x] 4. Inventory art: `tools/item-art.mjs`, 100 JPGs rendered.
- [x] 5. Balance pass: drop chances cut (see above), relic and helm budgets tested, signature bands pass.
- [x] 6. Art polish pass, arena drawings: every new weapon and helm reviewed front, side and rear at
      100 px per unit and in a live hunt at 390 px; eighteen redrawn (see the notes). Inventory paintings are
      being replaced by ChatGPT-generated images, so `tools/item-art.mjs` was left alone.
- [x] 7. Docs: `docs/mechanics.md`, Encyclopedia text, `CHANGELOG.md`.
- [x] 8. Verified in preview, committed, pushed and deployed (see the commit for this file).

## Notes for the next agent

- Re-render any painting with `node tools/item-art.mjs <key ...>` from `idle/` (relics as
  `relic.<id>`); `--sheet` also writes a 10-wide contact sheet and prints its path. Each painting is
  one entry in `weaponsArt`, `helmsArt` or `relicsArt`: `[glow colour, () => svg]`.
- Arena sprites: check in the browser on `fight.html` with `HadesSprites.get(spec, facing, anim, null, t)`;
  a spec needs `team, kit, weapon (the base), weaponLook (the unique), weaponTier, armor, shield, cracks,
  appearance: { helm }`. `sprite.x/y/w/h` are in arena units (scale by ~50 px to view).
- Arena polish (step 6) redrew flotsam, barnacle, scourge, chainhook, turnkey, kilnaxe, anviltongue, wisp,
  sootbow, squall and the helms optio, coralmitre, barnaclegalea, smokehood, wardenhood, headsmanhood, ringhelm,
  thunderveil. Lessons: lay weapon heads out with `flatAcross(aim, side)` as the base hammer, axe and maul do,
  or they go edge-on; detail under ~.03 units vanishes at arena distance; translucent smoke must go in
  `late` (after the ink outline, guarded with `!masking` inside `kept` gear) or it gets an outline and reads as
  bubbles; `championGear.longbow` takes a `tint` ({ timber, edge, tip }) for recoloured bows; hats get `skin`.
- Inventory paintings: the user is generating them with ChatGPT. The old candidates (relic.wristwrap, thunderveil,
  brokenstair, coralmitre, smokehood, relic.diploma, relic.kilnbrick) are covered by that.
- Ideas that would build on this batch are in `ideas.md` (set bonuses, a unique Collection page).

## Follow-up prompt

> All eight steps are done. When the ChatGPT-generated inventory images arrive, drop them in
> `idle/src/ui/art/items/` as 384 px JPGs named `<type>.jpg` (relics `relic.<id>.jpg`), check them on
> the Pack and item pages at 375 px and desktop, and ship as AGENTS.md says.
