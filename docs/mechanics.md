# Game mechanics

What the game does, with its numbers. Written 2026-12-01 against `8d4857b`. The code wins over this
file; fix it when they disagree. `docs/architecture.md` covers how it is built, and
`docs/idle-rpg-plan.md` is the original design, not a description of the build.

Paths are under `idle/src/rules/` unless said otherwise.

## Isidor in the 3D showcase

The [showcase](../idle/public/showcase.html?bout=wizard-sword&view=3d) has its own attacks in
`idle/public/engine/showcase-attacks.js`. Isidor has two spells alongside fire, frost and lightning.

- Soul Siphon takes .54 s to cast. The shot travels at 14 units a second and turns towards its target
  at up to 2.5 radians a second. Its base damage is 28. A living caster recovers half the health
  actually lost by the target, rounded to the nearest point and capped at full health. It is available
  after 2 s and rests for 8 s between casts.
- Sunburst takes .66 s to cast. A wave spreads 3.6 units from Isidor in .30 s, hitting each enemy
  it reaches once for 36 base damage and 42 stance. It goes through guards. It is available after
  4 s and rests for 10 s between casts.

## Sword and shield warriors in the 3D showcase

The [fighter picker](../idle/public/showcase.html?view=3d) orders fighters by their performance in
equal-health duels. The arena uses different health for each fighter and adjusts it for team size.

The skeleton, goblin and lesser demon each have 100 health in a duel or on a team, move at 2.45 units per second
and can block with a round shield. Their slash, thrust, rising cut, chop and kick deal 8, 10, 8, 12 and 4 base damage
and 12, 10, 15, 20 and 12 stance damage respectively. Each has .22 s more windup and .20 s more
recovery than Varro's equivalent. The ribs stay attached until the killing blow scatters
the skeleton's bones and gear. Brutus's hammer throws them farther than other weapons. The skeleton sheds no blood.
The goblin and lesser demon bleed and fall whole.

## Attributes in the 3D showcase

Open the [showcase lab](../idle/public/showcase-admin.html) to tune every fighter independently.
Each has ten ranks (1–99, default 50). The base fighter and move fields remain editable. Changes
are kept in the current tab and apply to the next 3D bout; a custom fighter inherits its weapon set.

For a rank `x`, its multiplier is `(50 + x) / 100`. At 50 the previous numbers stay the same.

| Attribute | Effect |
| --- | --- |
| Attack | Precision versus the target's Agility. For each rank below it, a contact has 0.5 percentage points more chance to glance (25% base damage, 50% stance); for each rank above it, +0.3 percentage points of natural critical chance. Sure hits cannot glance, and nobody evades while he is staggered or in ice. |
| Strength | Multiplies melee base damage and stance damage. Also resists staggers, half as much as Defence: incoming stance damage of every kind is divided by `(150 + Strength) / 200`. |
| Defence | Divides incoming base damage and stance damage by its multiplier. |
| Ranged | Multiplies crossbow projectile base damage and stance damage. |
| Magic | Multiplies spell base damage and stance damage, including magical projectiles and waves. |
| Agility | Multiplies walk speed and contests incoming precision, while he is on his feet. |
| Endurance | Multiplies the 100-point stamina capacity and 11-per-second regeneration. |
| Weapon mastery | Multiplies the animation clock in recovery after the last active strike. |
| Combat intelligence | Raises situational move preferences, combo and shield-tactic weights to its multiplier's power. |
| Vitality | Multiplies the selected duel or team health. |

Strength and Defence multiply against stance damage: 99 in both takes 54% of it, 1 in both 260%. They slow the build-up to a
stagger. They do not shorten one, and a very heavy blow, a fall, a kick into a shield or ice still stops a fighter at once.

A glance reads GLANCE in grey. It throws the target 35% as far, cannot haul, lift or freeze him and is never critical. It staggers only if
its stance damage breaks his balance. A kick into a raised shield is no glance: it drives the shield back as usual.

The initial values are neutral modifiers over the existing archetype numbers, not a new balance pass.
The main RPG and Fight Sim retain their existing rules.

## Custom fighter in the 3D showcase

The [creator](../idle/public/showcase.html?view=3d) holds one fighter per browser. The empty-handed figure can be dressed and saved.
For a bout, choose a weapon. It gives the custom fighter the original's attacks, movement, health and pace.
Sword, axe and flail go with any of three shields, chosen separately, and the sword also without one. Hammer, twin blades and crossbow need both hands.
The four garments affect appearance. Choose the fighter explicitly in the picker to add them to either side.

| Set | Original | Duel health | Team health | Pace |
| --- | --- | ---: | ---: | ---: |
| Sword and tall shield | Varro | 920 | 620 | 3.9 |
| War hammer | Brutus | 725 | 530 | 3.7 |
| Axe and round shield | Astrid | 485 | 435 | 3.8 |
| Sword and dagger | Kalypso | 820 | 680 | 4.4 |
| Flail and round shield | Drusus | 450 | 375 | 3.9 |
| Heavy crossbow | Cassius | 790 | 800 | 3.6 |

These are the defaults from `idle/public/engine/showcase-lineup.js`. The lab can change them for the current tab.

| Shield | Rules | Weight | Blocks in a row before a rival turns to tricks | Reel when it is kicked aside |
| --- | --- | ---: | ---: | ---: |
| Varro's tall shield | `scutum` | 11 kg | 2 | 0.35 s |
| Astrid's round shield | `round` | 4.5 kg | 4 | 0.20 s |
| Drusus's round shield | `round` | 4.5 kg | 4 | 0.20 s |

The shield decides the defense, the breath a block costs, how far a blow drives him back and where a blade stops. Both round shields share the rules, but each has its own face.
A slam, shove, rim blow or bash keeps its damage and its balance damage. Its push, reel and pause grow or shrink with the weight of the shield: a tall one throws 1.7 times as far
as a round one. Each weapon comes with the shield of its original, and that pair fights exactly like the original. Health is not adjusted for a swapped shield.

Without a shield the swordsman keeps Varro's health, pace, slash, stab, rising cut, chop and kick, and loses slam, rim and shove (`lone` in `showcase-attacks.js` and `showcase-ward.js`).
He blocks nothing. He tries to turn 7 in 10 blows he can with his blade and is too late for a fifth of those, for more if they are quick; war hammers, heavy greatswords, kicks, hooks, shields and shots are beyond it.
It is a handicap: in 12 duels each he beat the goblin every time and Varro twice.

The sword can be clean steel or rusty. That is only how it looks: damage, reach and bouts are the same.

## Premise and start

You are a gladiator who died on the sand and fights on in hell. A new shade picks a name and an
appearance (looks only), and arrives at level 1 with no gear, an empty Pack, 25 obols and 8 stat
points (`shade.ts`).

## Levels and stats

- Max level 100, max stat 99. XP to the next level is `50 × L^2.1 × 1.02^L`, rounded to 10 (`curve.ts`).
- 8 points to start and 1 a level, into Attack, Strength, Defence, Ranged and Magic. Level 100 has 107 total points to spend.
- Life is `150 + 3 × level`.
- Combat level (CL): `(Attack + Defence + best damage stat + half the other two) / 3`.
- With points to spend, Shade shows what one more point in each stat changes in XP an hour and in life
  lost a kill, on the current hunt or, when idle, the strongest safe enemy here, past the quick first
  kills (`statPreview.ts`). While that hunt stays risky with the point, the line starts with the chance
  to fall each kill before and after, to one decimal, if the two differ there. Each stat also names its
  nearest unlock and the points missing.
- Spend all as Blade, Tank, Archer or Mage splits points by a preset. Points can also be spent
  automatically on level-up. A new shade's first preset button also sets the automatic choice.
- Draught of Lethe (`10 × level²` obols) refunds every point; gear you no longer qualify for goes to the Pack.
- Saves from the three-point curve adjust training proportionally and offer one free rebuild in Shade.
  If training was reduced, the current hunt ends safely. Open Cinder Pit stakes are refunded because
  the matchup is redrawn. Equipped gear above your new ranks goes to the Pack, even if it is full.

## Combat formulas (idle hunts, `combat.ts`)

- Damage multiplier: `(1 + (stat − 1) / 40) × (1 + metal bonus + reinforcement)`, with armor, offhand
  and enchantment bonuses on top.
- Hit chance: `1 / (1 + (evasion / accuracy)^1.5 / 3)`, between 5% and 97%. A miss is a glance for 25%.
- Armor lets through `100 / (100 + armor)`. Magic ignores half the armor.
- A fighter swings half the time; a blade chasing a shooter or caster 42%.
- The weapon that deals more damage to the foe is used. Drawing the secondary adds 0.6 s to a kill.

## Hunting (`farm.ts`, `enemies.ts`)

- A kill cycle is fight + 3 s looting + rest. Resting heals 2.4% of life a second, 2% faster for
  each point of Defence (`DEF_MEND` in `combat.ts`): 30 Defence rests 1.6× as fast, 60 Defence 2.2×.
- The first 10 lifetime kills, against the Restless Shade only, take at most 4 s fighting and 1 s
  resting. What counts as dangerous is unchanged.
- A new shade's first kill always drops a bronze sword.
- Each enemy stat matches its level through level 10, then grows by 0.42 per level, rounded to the
  nearest rank. Arena and idle hunts use the same enemy stats.
- XP a kill: `10 + 4L + 0.04L²` (L is the enemy's level). Slayer enemies pay 15% more.
- Obols a kill: `1 + L / 2`, rolled between half and one and a half times.
- Hunts run while the app is closed, up to 24 h; the Ferryman's Lantern (25,000 obols, from level 15, Sutler tab) raises that to 48 h.
  A device clock set back gives nothing, and mining, fishing, the anvil, Energy, the Bloodmark and the shore
  keep the time they had left (`turnBack`).
- **Risky hunts:** a kill costing more than 75% of your life is risky, never locked, and pays 25% more
  XP and obols. The chance per kill to fall is 2% at 75%, 25% at 100% and then rises by 5 points for
  every 10 points more, to at most 90% (shown as Deadly from 50%). A fall keeps the XP, loses the
  run's obols and items, ends the hunt and bars hunting for 5 minutes. Only Slayer rank still locks a hunt.
- **Defence on risky hunts:** that chance is multiplied by `1 − 0.6 × steadiness`, where
  `steadiness = min(1, (Defence − 1) / (level × 0.5))`. Defence counts the charm's bonus, and the point
  every shade starts with does not count. It never goes below 1% a kill. Defence does not change
  which hunts are risky or what they pay. Only your shade has it: bots roll the bare chance. An
  enemy's card says how much your Defence takes off.
- **Food:** starting a hunt eats one chosen food. For that hunt it heals half its value after every
  kill (see Food below). Switching targets keeps the meal; stopping, travelling or falling ends it.
  A food chosen during an unfed hunt is eaten when you switch targets or start again.
- Hunt rows show XP and obols an hour, the share of life a kill takes, any warnings, and one drop with
  its odds: the enemy's rarest named unique that is neither in the Pack nor worn, or its scrap once
  none is left. Rows of enemies far above your level show "Far beyond you" instead of the life share.
  Open an enemy's name or portrait to see a larger image, fight and rest time and every drop with its
  chance per kill. Starting a hunt from a row scrolls to the running hunt.
- **Follow the best hunt** (optional): after each level, moves to the safe enemy in the same location
  paying at least 5% more XP. It never travels, leaves a risky hunt or drops a Slayer task.
- **What next** (`next.ts`): a better hunt or the next enemy too strong, a weapon step, and one quest
  step. The weapon step offers, with an Equip button, the Pack weapon the stats allow that gives at
  least 2% more kills an hour on the current hunt (or makes a risky hunt safe) without making a safe
  one risky; with no hunt, a higher metal of the same style. Failing that, it names the next weapon
  metal. Bare-handed, it sends you to the Pack.

**The live picture.** The fight shown changes nothing of the above. It is in 3D for a shade with any weapon but a sling, or with none, and in the 2D arena with a
sling or where 3D cannot run. Bare hands box, and a shield worn with them is not shown. Each enemy is played by one of the 3D fighters (`foes` in `figures.ts`), by looks alone: his numbers stay those of the table below.
Hunts in the Molten Forge are shown at Skull Gate, those of the other stages in the lava arena (`arenas` in `figures.ts`). Map, bout and rewards are the same in both.
Plate is drawn as plate in the metal of its tier, all other armor as leather (`GARMENTS` in `figures.ts`). That is looks only.

### Enemies and drops

An enemy has every stat at its level, 60% of a shade's life and gear one metal below its level.
The Restless Shade has 51 life.

| Location | Enemies (level) |
| --- | --- |
| Drowned Temple | Restless Shade 1, Shade Reaver 5, Bone Archer 10, Mire Lurker 13 (Slayer 3), Drowned Legionary 16, Drowned Centurion 23 |
| Molten Forge | Ember Cultist 30, Cinder Husk 34 (Slayer 6), Forge Thrall 37, Hollow Duelist 44, Slag Marksman 51, Pale Banshee 55 (Slayer 10) |
| Elysian Garden | Frost Revenant 58, Grave Warden 66, Chained Gaoler 70 (Slayer 14), Storm Wraith 74, Garden Reaper 82, Pit Champion 90, Pit Champion Archer 98 |

| Drop, rolled on each kill | Chance |
| --- | --- |
| Scrap of the enemy's metal | 1 in 8 |
| Soul essence (Slayer enemies) | 1 in 12 |
| A piece of the enemy's gear | 1 in 60 in all |
| The same, one metal better where the level allows | 1 in 250 in all |
| Charm (+2 to +5; +6 from Champions) | 1 in 2,000 |
| Champion weapon (Champions only, top metal) | 1 in 400 each |
| The enemy's own weapon with 1 empty gem socket (not Champion or quest weapons) | 1 in 1,500 |
| The same with 3 sockets | 1 in 15,000 |
| A named unique (see below; only its own enemies) | 1 in 700 to 1 in 10,000 |

Loot that doesn't fit in the Pack is sold at 40%, except socketed weapons and named uniques, which
are kept and let the Pack run over.

### Named uniques (`uniques.ts`, `masterworks.ts`)

130 named pieces in a fixed metal, never sold by the Sutler and never salvaged. Each has a
rarity (Rare, Epic, Legendary), shown as a blue, purple or gold frame. Rarity also marks older gear:
quest and Slayer weapons, one-socket weapons, the Ferry Bell and the hood are Rare; +5 and +6
charms and three-socket weapons are Epic; Pit Champion gear is Legendary. A unique weapon has the
timing, moves and handedness of its base weapon and its own damage (carried as power in the arena).
Helms are unique `helms` entries. Relics are `relic.<id>` items in the charm slot that add to
several stats; each checks one trained stat. The full list of the first thirty, with stats, odds and the day a player
meets each, is in `docs/items-plan.md`.

The other hundred (`docs/items-100.md`, the source of their roster) are all enemy drops, five or six per
enemy across the three zones: 40 relics, 30 helms and 30 weapons. Rare drops are 1 in 1,800 to 5,400,
Epic 1 in 4,500 to 10,500 and Legendary 1 in 12,000 to 20,000, so a farmed enemy gives about one to six
uniques a day of hunting. Relics add 3 to 7 points (Rare), 6 to 10 (Epic) or 10 to 13 (Legendary), and any
dropped relic of 8 or more points needs 50 in its stat. Helms keep style power between 1.02 and 1.10.
`tests/uniques.test.ts` holds these budgets and the weapon damage bands.

| Source | Uniques |
| --- | --- |
| Drops | Bonesaw (Shade Reaver, 1 in 800), Ribcage bow (Bone Archer, 1,000), Fletcher's finger bone (Bone Archer, 2,500), Tidecaller harpoon (Mire Lurker, 700), Eagle of the Drowned Legion (Drowned Legionary, 2,500), Drowned centurion's crest (Drowned Centurion, 1,500), Pyre-priest's censer (Ember Cultist, 1,200), Heart of the Last Ember (Ember Cultist, 4,000), Slagborn maul (Forge Thrall, 2,500), Hollow needle (Hollow Duelist, 1,200), Slag-sight crossbow (Slag Marksman, 1,200), Banshee's veil (Pale Banshee, 1,200), Rimeheart staff (Frost Revenant, 2,500), Headsman's crescent (Grave Warden, 2,500), Gaoler's cage helm (Chained Gaoler, 1,500), Eye of the Storm (Storm Wraith, 10,000), Reaper's Last Harvest (Garden Reaper, 8,000), Victor's laurel (either Pit Champion, 3,000) |
| Masterworks (Smithing station, made at once) | Eelskin cord (Fishing 3, Smithing 3; 15 grave eel, 10 grave-steel scrap, 600 obols), Foundry mask (Smithing 4; 20 obsidian shards, 4 cooked tier-3 fish, 1,200), Bellows crossbow (Smithing 6; 30 ember slag, 6 essence, 4,000), Lanternbearer's greatsword (Smithing 8, Slayer 12; 40 lantern-gold flakes, 20 essence, a ruby, 25,000). Each gives Smithing XP: 300, 500, 1,200, 4,000 |
| Quests | Grave obol, Centurion's vitis, Ferryman's silver, Stormcaller's rod, Charon's Due, Shard of the living sky (hunters' quests below) |
| Slayer | Hawk-eye visor (Slayer 10, 60 points), Broken chain link (Slayer 14, 120 points) |

| Relic | Stats | Needs |
| --- | --- | --- |
| Grave obol | +1 all | — |
| Fletcher's finger bone | +3 Ranged, +2 Attack | Ranged 10 |
| Eelskin cord | +3 Defence, +2 Ranged | Defence 12 |
| Heart of the Last Ember | +4 Magic, +2 Attack | Magic 30 |
| Ferryman's silver | +2 Attack, Strength, Defence | Defence 30 |
| Broken chain link | +4 Strength, +3 Defence | Strength 40 |
| Eye of the Storm | +5 Magic, +3 Attack, +2 Defence | Magic 60 |
| Shard of the living sky | +3 all | — |

### Signature effects (`signatures.ts`)

Each of the 46 unique weapons has one rule of its own, while it is held (main or drawn secondary).
In rated arena bouts `sim.js` resolves it from `stats.sig`; on hunts `combat.ts` and `farm.ts` count
it as below. Only clean (non-glancing) blows that deal damage trigger it, never kicks or bashes; a
killing blow triggers only Reap. Bleeds and burns stop once the bout is decided. A foe locked or shackled
in an arena bout also cannot dodge until it wears off.
Bleeds and burns tick every 0.5 s through armor, and a new one adds what was left of the old.

| Weapon | Signature | Arena | Hunt |
| --- | --- | --- | --- |
| Reaver's bonesaw | Serrated | bleed 25% of the hit over 3 s | ×1.10 damage |
| Ribcage bow | Rattling volley | +10% per clean shot in a row on the same foe, up to +50%; the chain breaks after 3 s | ×1.16 damage |
| Tidecaller harpoon | Undertow | pulls the foe 0.5 toward you, +35% stance, slows 1.6 s | enemy deals ×0.80 |
| Eagle of the Drowned Legion | Eagle's point | tip hits (80%+ of reach) +12% damage, +25% stance, stronger push | ×1.06 damage |
| Centurion's vitis | Beat time | every third clean hit +30% damage, ×1.8 stance | ×1.09 damage |
| Pyre-priest's censer | Pyre smoke | foe's accuracy −30% for 2.5 s | enemy deals ×0.88 |
| Hollow needle | Last note | critical chance 9% → 31% | critical chance +22% |
| Slagborn maul | Molten slag | heavy blows burn 25% over 3 s | ×1.10 damage |
| Bellows crossbow | White-hot | blows meet half the armor; burn 25% over 2 s | half armor, ×1.06 damage |
| Slag-sight crossbow | Clear sight | a glance deals 75% instead of 25% | glances deal 75% |
| Rimeheart staff | Rime | chills 0.7 s (×0.66 speed, ×1.3 action time) | enemy deals ×0.85 |
| Headsman's crescent | Headsman's due | a clean hit that leaves the foe under 20% life kills it (not the killing blow itself, so it stays rare) | the last 12% of life takes no time |
| Stormcaller's rod | Chain lightning | 22% of clean hits arc for 50% more to the nearest other foe (the same foe in a duel) | ×1.13 damage |
| Reaper's Last Harvest | Reap | heals 15% of damage dealt | heals 15% of the enemy's life a kill |
| Charon's Due | Moored | pins the foe 1.1 s (×0.62 speed) | enemy deals ×0.93, ×1.25 obols a kill |
| Lanternbearer's greatsword | Lantern flame | burn 35% over 3 s, healing you 60% of each tick | ×1.10 damage, heals 6% of the enemy's life a kill |
| Flotsam cudgel | Shipwreck | Each clean hit in a row lands 8% harder, up to 40%. The chain breaks after 3 s without a hit | ×1.12 damage |
| Brine-eaten spatha | Salt in the wound | Clean hits make the foe bleed for 20% more over 3 s | ×1.08 damage |
| Knucklebone sling | Knucklebones | Each clean shot in a row hits 10% harder, up to 40%. The chain breaks after 3.5 s without a hit | ×1.12 damage |
| Eel-catcher's leister | Barbed tines | Clean hits hook the foe toward you (30% more stance damage) and slow them for 1.4 s | enemy deals ×0.84 |
| Barnacle hammer | Breakers | Every third clean hit deals 30% more and 60% more stance damage | ×1.09 damage |
| Tribune's spatha | Drill | Every second clean hit deals 12% more and 30% more stance damage | ×1.12 damage |
| Scourge of the Drowned | Knotted lash | Clean hits make the foe bleed for 12% more over 3 s | ×1.10 damage |
| Pyre-tongue staff | Pyre tongue | Clean hits set the foe alight for 18% more over 3 s | ×1.10 damage |
| Husk-breaker | Cracked crust | Clean hits crack the foe's crust and burn for 20% more over 3 s | ×1.10 damage |
| Kiln axe | Ringing glaze | Each clean hit in a row lands 10% harder, up to 40%. The chain breaks after 3 s without a hit | ×1.12 damage |
| Chain-hook flail | Hook and haul | Clean hits haul the foe toward you (35% more stance damage) and slow them for 1.5 s | enemy deals ×0.82 |
| Anvil-tongue greatsword | Anvil heat | Clean hits sear the foe for 25% more over 3 s | ×1.10 damage |
| Smoke-wisp rapier | Smoke wisp | Clean hits leave smoke in the foe's eyes: 25% less accuracy for 2.5 s | enemy deals ×0.82 |
| Twin-fang katar | Second fang | Critical hits come 20% more often | +20% crit |
| Soot-fletched longbow | Soot sight | A shot that misses its mark still deals 65% instead of 25% | glances deal 65% |
| Cinder sling | Live coal | Clean shots burn for 18% more over 2.5 s | ×1.11 damage |
| Keening wand | Keening | Clean hits fill the foe's ears with keening: 40% less accuracy for 3 s | enemy deals ×0.86 |
| Winter-grove spear | Winter grove | Every clean hit chills the foe for 0.6 s: slower steps, slower blows | enemy deals ×0.80 |
| Hoarfrost bow | Hoarfrost | Every clean shot chills the foe for 0.5 s: slower steps, slower blows | enemy deals ×0.89 |
| Gravedigger's mattock | Dig | Every third clean hit deals 35% more and nearly double the stance damage | ×1.10 damage |
| Lychgate greatsword | Grave-light | Clean hits light the foe with grave-fire for 32% more over 3 s, and the fire heals you for half of it | ×1.08 damage, heals 4% of damage |
| Turnkey's flail | Locked in | Clean hits lock the foe in place for 0.9 s. Hunts pay 15% more obols a kill | enemy deals ×0.92, ×1.15 obols |
| Shackle crossbow | Shackled | Clean shots shackle the foe in place for 1 s. Hunts pay 10% more obols a kill | enemy deals ×0.93, ×1.10 obols |
| Thunderhead staff | Thunderhead | 20% of clean hits arc for another 50% as lightning, to a second foe when there is one | ×1.12 damage |
| Squall longbow | Squall | 20% of clean shots arc for another 45% as lightning, to a second foe when there is one | ×1.10 damage |
| Gleaner's sickle | Glean | Heals 14% of the damage it deals | heals 14% of damage |
| Orchard-keeper's glaive | Pruning | Clean hits make the foe bleed for 30% more over 3 s | ×1.12 damage |
| Sand-drinker | Drinks the sand | Heals 8% of the damage it deals | heals 16% of damage |
| Dawnstring | First light | Each clean shot in a row hits 12% harder, up to 60%. The chain breaks after 3 s without a hit | ×1.14 damage |
| Maul of the Broken Stair | The climb | Heavy blows burn for 50% more over 3 s, and the burn heals you for part of it | ×1.10 damage, heals 4% of damage |

`node tools/signatures.ts [bouts]` in `idle/` measures each: hunt XP an hour with and without it
(+4% to +16%) and against a common weapon of the same base and metal, and a mirror against the same
shade without it (about 55–69% wins). `tests/signatures.test.ts` keeps them in those bands. Each unique's
item page shows the signature and loops an arena clip of it (`signatureDemo.ts`).

## Gear (`gear.ts`)

Eight metals. The number is the weapon, Ranged, Magic or Defence stat needed.

| Bronze | Iron | Grave-steel | Obsidian | Ember-forged | Styx-tempered | Nightglass | Lantern-gold |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 10 | 16 | 23 | 30 | 38 | 46 | 55 |

- Each metal above bronze adds 5% weapon power, 4% accuracy and more armor.
- NPC gear and loot tiers use enemy level thresholds 1, 10, 20, 30, 45, 60, 75 and 90.
- Slots: weapon, secondary, offhand, head, armor, charm. The head slot holds a hat or helm, apart from
  the armor; armor never draws a helmet on the shade.
- Two-handed weapons take no offhand. Bows, crossbows and slings allow only a buckler. Magic weapons
  allow a buckler or codex.
- The codex adds 15% spell damage in bronze and 2 points per metal; no armor, no block or bash.
- Sun & Tide gear costs 4 scrap per piece at the Workshop. Both melee weapons allow shields.
  The Sun khopesh deals 15 in hunts (0.32 s windup, 0.38 s recovery). At the edge of reach,
  Sun snare hooks for 11 arena damage with −1.2 push. The Tide lance deals 16 in hunts
  (0.37 s windup, 0.41 s recovery). Inside 1.75 against melee, Undertow interrupts for 9
  arena damage with 1.7 push. Each move has a 3 s cooldown. Sunscale gives ×1.05 arena
  mobility and Tideguard ×0.96.
- Armor has its own resistances, evasion and a bonus to one style. Every sutler sells all 20 in
  its metal. Armor rating is the base × (0.6 + 0.1 × tier); resistance is less damage taken from
  that style; arena speed is `mobility` in `data.js`.

| Armor | Style | Style power | Base armor | Evasion | Melee | Ranged | Magic |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Sunscale harness | melee | +7% | 4 | +8% | -2% | -9% | -3% |
| Tideguard coat | melee | +2% | 8 | -3% | -4% | -6% | +14% |
| River scale coat | melee | +4% | 9 | -2% | +6% | +2% | -10% |
| Cinder mantle | magic | +7% | 5 | +4% | -8% | -6% | +12% |
| Plate | melee | +6% | 12 | +0% | +2% | +12% | -10% |
| Lorica segmentata | melee | +0% | 10 | -5% | +0% | +10% | -12% |
| Cuirass | melee | +3% | 6 | +5% | -2% | +3% | -4% |
| Leather | ranged | +9% | 7 | +15% | -7% | +2% | +10% |
| Wolf pelt | ranged | +8% | 2 | +20% | -10% | +0% | +8% |
| Robes | magic | +12% | 3 | +10% | -5% | -8% | +2% |
| Grave-mail hauberk | melee | +2% | 9 | -1% | +5% | +7% | -8% |
| Linen linothorax | melee | +4% | 5 | +8% | -3% | +6% | -2% |
| Ossuary lamellar | melee | +9% | 8 | -4% | +3% | -3% | -8% |
| Boar-hide jerkin | ranged | +6% | 8 | +10% | -2% | +5% | +3% |
| Ashen cloak | ranged | +11% | 1 | +24% | -12% | -4% | +6% |
| Quilted gambeson | ranged | +4% | 9 | +5% | +3% | +8% | -2% |
| Burial shroud | magic | +9% | 2 | +15% | -6% | -4% | +5% |
| Ember vestments | magic | +16% | 2 | +6% | -9% | -10% | +0% |
| Rime-woven robe | magic | +6% | 4 | +7% | -5% | -5% | +15% |
| Ferryman’s habit | magic | +8% | 7 | +2% | +2% | +3% | +3% |

- Hats and helms (`helms` in `gear.ts`) use Defence like armor and every sutler sells all 19 in
  its metal. Their armor (base × (0.6 + 0.1 × tier)) adds to the armor's, their evasion adds to the
  armor's, and their style power multiplies the armor's for weapons of that style. In the arena the
  sim gets the helm's armor and evasion in the fighter's stats and its power folded into the
  fighter's style power; the shade wears it on the head (`appearance.helm`).

| Hat | Style | Style power | Base armor | Evasion |
| --- | --- | --- | --- | --- |
| Crested galea | melee | +2% | 4 | -2% |
| Feathered leather cap | ranged | +2% | 2 | +3% |
| Ashen cowl | magic | +3% | 1 | +2% |
| Murmillo fish helm | melee | +3% | 6 | -3% |
| Thraex griffin helm | melee | +4% | 5 | -2% |
| Secutor helm | melee | +1% | 7 | -4% |
| Horned spangenhelm | melee | +4% | 4 | -1% |
| Raider’s spectacle helm | melee | +2% | 6 | -2% |
| Jarl’s fur-trimmed helm | melee | +5% | 3 | -1% |
| Valkyrie winged helm | melee | +3% | 5 | +0% |
| Crusader great helm | melee | +0% | 8 | -5% |
| Hounskull bascinet | melee | +2% | 7 | -3% |
| Kettle hat | melee | +1% | 5 | +0% |
| Outlaw’s feathered hat | ranged | +3% | 1 | +4% |
| Ferry-hand’s straw hat | ranged | +1% | 1 | +5% |
| Starry wizard hat | magic | +4% | 0 | +2% |
| Ember witch’s hat | magic | +5% | 0 | +1% |
| Seer’s crescent hat | magic | +3% | 1 | +3% |
| Ossuary skull mask | magic | +4% | 3 | +0% |

- A charm adds to one stat, needs that stat at `max(1, (amount − 2) × 12)`, and applies after the check.
  The Ferry Bell is +2 Defence. The Gaoler's hood is +12% damage on your Slayer task, hunts only.
- Eight quest and Slayer weapons move like a common one and hit harder. Champion weapons (gladius,
  sica, pilum, composite bow) only drop from Champions.
- Sell price is 40% of value for looted and bought gear; raw scrap sells at 0.6% of its value, so a
  Lantern-gold flake is worth 3.2 obols and a full day of mining them 46,310: a second income beside hunting
  (checked with `tools/pacing.js`). A sale of those is rounded down once, on its total (476 bronze scrap pays
  17 obols), and a sale worth 0 is refused. Loot the Sutler takes because the Pack is full is still priced
  piece by piece.
- **Reinforced and enchanted weapons** sell as the plain weapon (40% of its value) plus 1.5 times the raw sale
  value of the scrap reinforcing took, rounded down on the total: a looted Lantern-gold sword pays 11,972
  plain and 12,319 at +8. Enchanting adds nothing to the sale. The value used elsewhere (the Sutler's price,
  ranking finds) still rises with both.
- **Forged gear** sells for 1.5 times the raw sale value of the scrap it took (reinforcing included), at least
  1 obol: a Lantern-gold plate pays 19, a looted one 16,764. The save counts forged copies per item name
  (`shade.forged`); they are sold, salvaged and delivered first. A worn copy counts as a forged one first, so
  wearing a piece and taking it off leaves it forged. Reinforcing and enchanting keep it forged. Gear forged
  before this count existed sells as looted.

## Pack (`shade.ts`, `salvage.ts`)

- 32 slots. Identical items share a slot, up to 999. A Pack that runs over (gear returned by Lethe, kept
  weapons and uniques) still takes more of a stack with room and any exchange that needs no further slot,
  such as putting on gear or reinforcing; only what needs another slot is refused.
- In the equipped gear preview, Turn left and Turn right step through eight angles. Walk shows
  the shade moving and turning. Selecting an angle stops the walk.
- **Salvage** (optional): a further looted copy of a weapon, shield, hat or armor you already hold becomes
  1 scrap, if it is no better in metal than what you wear in that slot. One of each is kept. Nothing
  reinforced, enchanted or from a Champion is salvaged. A button salvages spares already held, and **Sell all
  spares** sells the same list.
- **Selling** (`sales.ts`): **Sell spares** on a stack leaves one; it is not offered for anything with a rarity,
  reinforced or enchanted. Selling anything with a rarity asks first. Every sale can be undone for 6 s, unless
  its obols are spent or the Pack is full.
- **Lock** (item page, `shade.locked`): a locked item can't be sold or salvaged, by a button or as new loot.
  Locks are per item name and metal, so every copy shares one, and reinforcing, enchanting or setting a gem
  carries it to the new item. Delivery quests and crafting can still use a locked item.
- **Auto-equip** (optional, `farm.ts` `autoEquip`): after a new kind of item lands or a level, puts on
  Pack gear that is a clear upgrade for the current hunt. Safe beats dangerous, then kills an hour. An
  empty slot takes anything that helps (or keeps the rate and takes less damage); worn gear is
  replaced only by +2% kills an hour. Main slots only, never the secondary.
- **Gear labels** (`gearGain.ts`): the Sutler rows, suggestions, the Pack's Try on and item pages give the
  whole-percent change in kills an hour against the current hunt, or with no hunt the first enemy of the
  location, which is then named. A swap that turns a risky hunt safe says so first; one that turns a safe hunt
  risky gets no list label. A note says a safe hunt no longer pays the extra 25% XP and obols. Suggestions are
  up to three, one a slot: those that make the hunt safe first, then by kills an hour.

## Story, quests and locations

**The Last Crossing** (`quests.ts`), on Hunt in the Temple:

1. Sound the landing: 3 kills. 50 obols, opens Mining.
2. A patch for the hull: deliver a bronze buckler. 100 obols.
3. The other ferryman: beat the Tollkeeper in a watched duel. 150 obols, the Ferry Bell, opens the
   Molten Forge, and shows the first glimpse of the living (reread in the Encyclopedia). Each challenge is
   a new bout: the seed is 6210 plus the number of earlier tries, so a lost duel can be won later. A try
   counts when the bout opens.

**Story chapters** (`story.ts`, card on Hunt in the chapter's location). Each step is claimed on its card for
obols; kills count only while that step is current. A boss duel is a watched bout against the named enemy's
fighter; each challenge uses the step's seed plus the number of earlier tries, so a lost duel can be won later.
At level 35–40 a sample shade beats the Slag Marshal about half the time; the Gatekeeper about half the time
at level 60–66 (a staff does worse against him). On Hunt, select a location name below the route map to
preview its painting, even if it is locked. Travel ends the hunt and banks what it won.

| Chapter | Step | Goal | Reward |
| --- | --- | --- | --- |
| The Last Ember (Forge) | Ten souls to stoke it | 10 Forge hunt kills (older saves keep `forgeKills`) | 200 |
| | Metal that remembers | deliver 10 Grave-steel scrap | 300 |
| | The Slag Marshal | beat the Forge Thrall (L37) as the Slag Marshal | 400, opens the Elysian Garden, second glimpse |
| The Open Gate (Garden) | Paths that lead back | 15 Garden hunt kills | 500 |
| | Wedges for the hinges | deliver 10 Obsidian shards | 600 |
| | The Gatekeeper | beat the Grave Warden (L66) as the Gatekeeper | 800, third glimpse |

A shade whose Garden was already open counts The Last Ember as done.

**Apprenticeships** (`skillUnlocks.ts`):

| Quest | Needs | Opens |
| --- | --- | --- |
| The Anvil's Due | 20 Mining XP | Smithing |
| A Line in the Black | 20 Smithing XP | Fishing |
| The Ashen Hearth | 5 Fishing XP | Cooking |
| The Gaoler's Summons | the buckler delivered | Slayer |

**Side quests** (`errands.ts`), each once:

| Quest | Ranks | Hand over | Reward |
| --- | --- | --- | --- |
| The Gaoler's Supper | Fishing 2, Cooking 2 | 5 cooked tier-1, 3 tier-2 fish | 150 obols, cleaver |
| The Second Anvil | Mining 2, Smithing 2; offered after 2 days since the shade was made | 8 iron scrap | 200, second forge order slot |
| The Drowned Smith's Blade | Mining 3, Smithing 3 | 12 grave-steel scrap | 250, Widow's edge |
| The River Contest | Fishing 3, Smithing 3 | 10 tier-3 fish, 4 grave-steel scrap | 300, gaff |
| The Restless Warden | Slayer 5 | 3 essence | 300, Warden's pike |
| Beneath the Seventh Seam | Mining 4, Smithing 4 | 10 obsidian shards, 4 cooked tier-3 fish | 500, Seam-breaker |
| The Lantern Rite | Magic 30, Smithing 4, Slayer 8 | 10 essence, 8 obsidian shards | 500, enchanting |
| The Glutton Below | Slayer 12, Smithing 5, Cooking 4 | 12 essence, 8 cooked tier-4 fish, 8 ember slag | 1,500, Glutton's fang |

**Hunters' quests** (`errands.ts`), each once, need a shade level instead of trade ranks:

| Quest | Needs | Hand over | Reward |
| --- | --- | --- | --- |
| The Unpaid Toll | level 8 | 20 bronze scrap | 100, Grave obol |
| The Last Roll Call | level 22 | 15 iron scrap, a bronze spear | 400, Centurion's vitis |
| The Ferryman's Wages | level 45 | 20 obsidian shards, an iron war maul | 1,500, Ferryman's silver |
| The Storm Above the Garden | level 62, Magic 55 | 20 ember slag, an obsidian staff | 3,000, Stormcaller's rod |
| Charon's Due | level 75, Slayer 10 | 25 Styx silt, 15 essence, an ember glaive | 6,000, Charon's Due |
| A Glimpse of the Living Sky | level 85 | 30 nightglass slivers, 25 essence, a Styx falx, a sapphire | 10,000, Shard of the living sky |

A quest weapon's pattern can then be forged, in its metal or better, for 8 scrap.

## Trades

Open Workshop from the title screen or the game menu. Mining, Smithing, Fishing, Cooking and
Enchanting have separate stations. The Workshop shows which gathering jobs are active or paused.
Set rations at the Cooking station or on Hunt.

Mining, Smithing, Fishing and Cooking rank 1–8; rank is `1 + √(XP / 40)`.

- **Mining:** one scrap every 6 s from the chosen seam, 5 × tier XP.
- **Fishing:** one fish every 8 s, 5 × tier XP.
- Both run while away and pause while the Pack has no room (`gathering.ts`).
- **Smithing** (`trades.ts`): 4 scrap makes a piece of that metal (8 for a quest weapon), 20 × tier XP per piece.
  Forging takes time: `12 + 6 × tier` seconds a piece (double for a quest weapon), so a bronze sword is 18 s and a
  10-sword order is 3 minutes. An order is 1 to 10 pieces of one recipe; its scrap is paid when it is placed, and
  cancelling returns the scrap for the pieces not yet made (the piece in hand loses its time only). Pieces land
  in the Pack one at a time, while hunting and while away (`catchUp`, same 24 h or 48 h cap). Forged gear is
  for wearing: it sells for little (see Selling above). With no room the
  piece waits, the wait is not worked off later, and the Workshop shows a !. **Queue:** one order at a time at
  first; The Second Anvil (below) opens a second, which starts the moment the first finishes. With two orders,
  **Swap orders** trades their places: the piece in hand loses its time, finished pieces and paid scrap stay with
  their order. **On Hunt:** one line under What next names the order in hand, the piece it is on and the time that
  order still needs, and opens Smithing; while the Pack has no room it reads "Anvil paused: Pack full" and opens
  the Pack. Reinforcing and setting gems are instant; reinforcing one weapon of a stack needs a free Pack slot. **The form** opens on the last order's metal and pattern.
  With none remembered it takes the pattern of the weapon in hand (the sword if the anvil has no such recipe) in
  the best metal the shade can forge and has scrap for one piece of, or else the best metal of its rank. While
  A patch for the hull still needs its buckler, any other choice carries a note asking for a Bronze one.
- **Gems and sockets** (`gear.ts`, `exchange.ts`): a socketed weapon keeps its sockets through reinforcing
  and enchanting. A gem in a socket is permanent. Ruby +6% power, Sapphire +8% accuracy, Onyx +3% power
  and +4% accuracy; three rubies add 18%, under a +9 reinforcement's 27%. Socketed weapons can't be sold
  or salvaged, and a full Pack keeps one anyway. Gems are set at the Smithing station.
- **Grand Exchange** (Sutler tab, level 10): the only place gems are sold. Each UTC day every gem has
  0 to 3 (Onyx 0 to 2) for sale at its base price (Ruby and Sapphire 4,000, Onyx 7,000) from −15% to +25%.
  A gem still in your Pack sells for 1,000; a socketed weapon can never be sold.
- **Reinforcing:** +1 to +9, each +3% weapon power, costs `2 × target` scrap of the weapon's metal.
  Safe up to your Smithing rank. One step past it breaks the weapon with chance `10% + 2% × target`.
- **Cooking** (`supplies.ts`): burns 33% at the fish's own rank, 11 points less per rank above. 6 × tier
  XP per fish cooked.
- **Food** heals 25, 40, 60, 85, 115, 150, 190, 230 by tier. A hunt eats one and restores half of that
  after each kill. Not used in duels, the Pit or PK.
- **Enchanting** (`enchant.ts`): Magic 30, weapon of Grave-steel or better (not Champion). Ember: +8%
  power. Seer: +12% accuracy. Costs `tier + 2` essence, 3 scrap and `100 × tier²` obols.

## Slayer (`slayer.ts`)

- Rank 1–20, `1 + √(XP / 50)`. Only task kills give XP: `6 + L / 2` each.
- A task is 12–30 kills of one of the five strongest safe enemies here, up to 5 levels above you.
- Reward: `5 + L / 10` points (triple every fifth in a row) and `2 + L / 25` essence.
- Skip for 4 points and keep the streak, or give up free and lose it.
- The Gaoler sells essence, the hood (Slayer 5), the barbed lash (8), the Hawk-eye visor (10, 60 points), the Mourning bow (12) and the Broken chain link (14, 120 points).

## Magic (`magic.ts`)

Mana capacity `70 + 2 × Magic`; a bout starts 30 below it.

| Spellbook | Magic | Spells |
| --- | --- | --- |
| Ember Rite | 1 | Ember Bolt, Iron Ward, Second Wind |
| Winter Vigil | 5 | Frost Lance, Winter Barrage, Glacial Shell |
| Storm Litany | 9 | Arc Flash, Thunderclap, Tailwind |

## Sutlers (`shop.ts`)

| Sutler | Location | Sells | Restocks (UTC) |
| --- | --- | --- | --- |
| Eudora of the Steps | Temple | bronze | 00:00 |
| The Iron Widow | Forge | iron, bronze heavy weapons | 08:00 |
| Ione the Gravekeeper | Garden | grave-steel, staves, codices, charms | 16:00 |

Five of each item per reset.

## Arena bouts (`idle/public/engine/`)

Watched fights, the Gloam, raids, the Pit and the Tollkeeper are simulated bouts. Fights take no input.

- Fighters move, attack, use each weapon's second attack, kick, bash, block, cast and swap weapons.
- Energy caps at 100. A weapon swap costs 7 and has a 1.8 s cooldown.
- Dash unlocks one recharging charge at trained Attack, Ranged or Magic 10. The drawn weapon
  determines whether the shade dashes, rolls or blinks. Enemies have one charge; archers and casters
  from level 30 have two. Pit Champions Varro and Cassian get two and three respectively. Fight Sim kits
  start with two.
- The counter window: when two rated champions (builds with stats, not catacomb creatures or the Fight Sim)
  fight, a dodge opens the next exchange. A dash, roll or blink that dodges leaves the dodged fighter open for
  1.6 s: no dash, roll or blink of their own and no sidestepping a shot. A blade dashing out of a blade's swing
  comes out on the attacker's flank at the distance it likes to stand, so it flows into a Dash-strike (a sweep
  that hits all round is still leapt clear of). A blade dashing past a shot heads 0.9 rad off the line to the
  shooter. A shooter or caster that rolls or blinks away from a crowding blade leaves it open for 1.2 s, and
  the blade moves 25% faster for 1.2 s. After either kind of roll or blink, the next shot or spell winds up
  twice as fast if it begins within 0.6 s of coming out. Rolls and blinks prefer to land in sight of the rival.
- Range bands on melee blows, by distance between bodies. Long weapons (rapier, Tide lance, spear, trident, glaive,
  greatsword, falx, the sword's Lunge): shaft (under 55% of reach) 85% damage, 80% stance, 0.1 s longer
  recovery and no trident slow; tip (80% or more) 120% damage, 115% stance. Short weapons (gladius, sica, katar,
  Low stab, Spike, Haft jab): close (under 70%) 105% damage and stance; far (92% or more) 94%. Others are flat.
  Long weapons give ground under 60% of reach and aim for 88% of it; short ones close to 70%.
- Lunge: a rapier, Tide lance, spear or trident thrust steps the fighter 0.25 forward over 0.08 s as it lands (the sword's
  Lunge 0.3), never into the rival's body, so the tip reaches 2.7 (rapier), 2.97 (Tide lance), 3.05 (spear), 3.1 (trident) and
  3.05 (Lunge) against the sword's 2.0. A lunging fighter attacks from up to reach + lunge and stands off by it.
- Arena weapon damage differs from the Pack's number for most weapons, tuned so every melee weapon wins
  38–63% on average against equal-level builds in the level-30 test (`idle/tools/arena-balance.ts`): spear 15, axe 25, mace 17,
  Sun khopesh 14, Tide lance 17, hammer 16, flail 19, maul 48, greatsword 39, falx 31, glaive 39, rapier 9, trained katar 11,
  gladius 11 (Low stab 20), sica 12, sword 14 (trident 14 as in the Pack). The idle hunt and the shop use the Pack's numbers.
- Ranged weapons are tuned the same way against every weapon and spellbook (every one wins 35–67% at equal
  level): longbow 27 (Full draw 36), heavy crossbow 37 (Siege bolt 40), repeating bow 16 (Volley 12 an
  arrow), sling 14 (Lob 16), crossbow 26 (Braced shot 37), pilum 31 (throw 25), composite bow 19 (Snap shot 11).
- A rated fighter reads 40% of incoming shots, decided once a shot: it sidesteps an arrow in flight or cuts
  back against one being aimed. The Fight Sim's own champions read 70%.
- Cornered: a shooter or caster with no dash charge, within 3.2 of a blade that stands between it and the middle
  of the floor while it is past 78% of the way to the wall, slides along the wall away from the blade instead of
  backing into it. It fires a Wall shot or Wall cast (45% shorter windup, at most every 2.2 s), and a champion
  kicks 90% of the time up close (others 30%); a cornered kick is a Shove that pushes 1.5× as far.
- Parry: a fencing blade with no shield up turns aside a light melee blow it faces (never a heavy blow, kick,
  bash, shot or spell): rapier 20%, sword, gladius and sica 12%, katar and greatsword 8% (Fight Sim champions
  ×1.25). It costs 6 energy and 30% of the blow's stance, adds 0.25 s to the attacker's recovery and opens a
  0.7 s window for a Riposte: 40% shorter windup and 120% damage.
- Blocks: 34% of blocked melee blows are perfect (a 0.9 s window for a riposte bash at 150% damage and more push).
- A heavy swing (maul, greatsword, glaive, falx, Whirlwind) is committed: only a kick, a shield bash or another
  heavy blow interrupts its windup; quick counters (Counter jab, Sweeping riposte, Haft jab, Shaft sweep) do not.
- Blows build stance; a broken stance staggers for about a second and the target takes 15% more.
- Rear hits and 9% of others are criticals (×1.28). Rated misses glance for a quarter.
- Damage rises 2.5% a second after 45 s. A bout with no winner at 150 s is a draw.
- Once a bout is decided, nothing still in the air hurts the winner: a fallen shooter's arrow or bolt flies on
  to the wall. While it is undecided, as in a 2v2, that shot still hits.
- The live hunt and Watch a kill are for show; they never change the save.
- In both, heavy contact holds the picture for a moment: a heavy blow 0.08 s, a perfect block 0.07 s, a critical
  0.055 s, a parry 0.05 s, another hit 0.02 s and the blow that ends the bout 0.14 s. The live hunt then runs
  1.3× fast until it has caught up. It skips a hold that would leave it more than 0.15 s behind or make the fall
  late, so the enemy still falls when the hunt makes the kill. It does not hold with reduced motion, or while it
  is far behind (just opened, a hidden tab, a watched bout on top).

### Boons (`boons.ts`, `boons` in `engine/data.js`)

Before every Gloam attack (1v1 and 2v2), raid and Cinder Pit bout each side draws one boon from the bout's
seed (`hash(seed:boon:team)`, six equally likely); teammates share it. Gloam practice bouts draw from their
own seeds. Hunts, the Tollkeeper and the Fight Sim have none. Against no boon each adds about 8–11
points of win rate at level 30.

| Boon | Effect |
| --- | --- |
| Ember Stride | The first clean blow within 1.6 s of a dash, roll or blink burns the foe for 40% of its damage over 3 s |
| Storm Chain | Every third clean blow arcs lightning for 35% of its damage to the nearest other foe (else the same one) |
| Blood Thirst | Heals 12% of the damage of each clean blow |
| Ash Ward | Starts behind a ward of 8% of max life that lasts until broken |
| Red Fury | +20% damage while below half life |
| Swift Shade | +1 dash, roll or blink charge |

### Catacomb creatures, waves and blessings (`engine/data.js`, `engine/sim.js`)

Used by the catacombs and the Fight Sim's `?preset=pack`.

| Creature | Speed | Life | Dashes | Attack (reach, damage, windup / recovery) |
| --- | --- | --- | --- | --- |
| Ash Hound | 4.4 | 46 | 1 | Fangs: thrust with a 0.25 step, 1.55, 10, 0.30 / 0.45 s |
| Grave Wisp | 3.0 | 52 | 0 | Cold spit: bolt at speed 8, 7.5, 12, 0.60 / 0.60 s |
| Tomb Brute | 2.5 | 105 | 0 | Grave fists: heavy slam of radius 1.4, 1.6, 26, 0.85 / 0.75 s |
| Gate Hound | 3.4 | 320 | 0 | Maw: heavy sweep, 2.3, 24, 0.55 / 0.60 s. Three spells, below |
| Bellows Keeper | 3.4 | 320 | 0 | Forge hammer: heavy slam of radius 1.5, 1.9, 30, 0.66 / 0.60 s. Three spells, below |
| Pale Warden | 3.1 | 320 | 0 | Lantern staff: sweep, 2.3, 20, 0.55 / 0.60 s. Three spells, below |

| Gate Hound spell | Used at distance | Warning, then | Cooldown | Damage | What it does |
| --- | --- | --- | --- | --- | --- |
| Dread Howl | up to 4.2 | 1.25 s | 11 s | 13 | Ring of radius 4. Whoever it hurts flees for 1.2 s |
| Three-Head Fire | 2.8 to 11 | 1 s | 6 s | 29 each | Three fireballs 0.36 rad apart, speed 9, reach 11 |
| Gate Leap | 3 and more | 1.15 s | 9 s | 45 | Lands on a circle of radius 2 where the champion stood; in the air for the last 0.45 s |

| Bellows Keeper spell | Used at distance | Warning, then | Cooldown | Damage | What it does |
| --- | --- | --- | --- | --- | --- |
| Slag Toss | any | 1.1 s | 5.5 s | 22 | Molten iron onto a circle of radius 1.35, which burns on for 5 s: 2.5% of max life every 0.6 s, past armor |
| Stoke | up to 12 | 1.2 s | 7 s | 34 | A lane of fire 1.9 wide and 13 long, through where the champion stood |
| Hot Chain | 2.3 to 9 | 0.9 s | 6.5 s | 12 | A lane 1.1 wide. Whoever it hurts is dragged to the boss |

| Pale Warden spell | Used at distance | Warning, then | Cooldown | Damage | What it does |
| --- | --- | --- | --- | --- | --- |
| Grave Light | 2.2 and more | 0.9 s | 7 s | 18 each | Three bolts 0.7 rad apart, speed 3.6, reach 12, turning after their target at 1.7 rad/s. Tall stone stops them |
| Judgement | any | 1.2 s | 8 s | 34 | Four circles of radius 1.35: one where the champion stood, three scattered 2.2 to 4 from it |
| Cold Gaze | up to 5 | 1 s | 10 s | 12 | A cone 1.25 rad wide, 6 long. Whoever it hurts is rooted for 1 s |

- Of the spells that fit the distance the boss casts the one unused longest, else it bites. The first comes no
  sooner than 2 s into the bout, the next 2.2 s after a spell ends (at once after a howl). Cooldowns and that
  gap shrink by the Unchained haste; warnings don't.
- The boss stands still to cast, takes no stance damage meanwhile and can't be interrupted by a bash, kick or wall slam. A freeze still cuts the spell off.
  Spells always land clean (no glance) and can't be blocked, except that a shield can stop a fireball.
- A fighter standing on a mark rolls once to notice it (champions 80%, creatures 30%), gives up a blow still
  being raised, and walks out, dashing when walking is too slow. Noticing is not always enough, fire least of all.
- A feared fighter runs from the caster and can't attack, cast, block or parry. It can't be feared again for 8 s
  after the fear ends.
- A rooted fighter can strike but not walk, dash or lunge. Fear and root share that 8 s wait, so neither follows the other.
- A burning pool spares the boss's side. A champion who notices one gets out and walks round it.
  Burning floor is not left by the Gate Hound's fire.
- A leaping boss can't be hit. A boss that dies mid-cast casts nothing.
- They never swap, kick, bash or parry. Their hide protects like 8 armor and takes every style in full.
- A wave enters once its team is down to one, or to none if only one stood there. Arrivals appear at least 3 units
  from the other side, clear of obstacles, and cannot act or be hit for 0.5 s. No side wins while a wave is left.
- A boss phase fires once when life drops under its mark. It may call a wave, quicken the boss (walk and attacks),
  start vents, throw more pools or let the boss blink away. A boss that dies calls nobody.
- A larger fighter (elite 1.35, boss 1.85) is wider for blows, shots, crowding and walls.
- A fighter can start below full life, and can hold several blessings (boons with their own numbers).

### Catacomb runs (`rules/catacombs.ts`)

Played two ways. The start screen's **Catacombs** card (`#catacombs`) is free practice: nothing is spent, paid
or saved. Lanternfall's **Catacombs** tab (`#grind/catacombs`, `delve.ts`) is for pay; see "In Lanternfall"
below. `node tools/catacombs.ts` in `idle/` plays whole runs for balance.

Practice champions are sample shades of level 10, 30, 60 or 90 with their path's points and gear: Varro (gladius
and scutum; his melee power is 13/11 of normal, so the arena's gladius hits as hard as a sword), Cassian (bow and
buckler) and Livia (ember staff and robes). Your own shade fights at its level with today's gear.

| Dungeon | Rooms, boss included | Creature scale | Whole-run XP (share of the level) | Obols (× obols per kill) |
| --- | --- | --- | --- | --- |
| I · The Flooded Stair | 5–7 | 0.74 | 2% | 12 |
| II · The Furnace Galleries | 8–11 | 0.92 | 3% | 25 |
| III · The Pale Descent | 12–15 | 1.13 | 4% | 45 |

| Creature | Life | Damage |
| --- | --- | --- |
| Ash Hound | 0.20 | 0.25 |
| Grave Wisp | 0.24 | 0.26 |
| Tomb Brute | 0.45 | 0.37 |
| Elite (1.35× size) | 0.85 | 0.54 |
| Gate Hound (1.85× size) | 3.40 | 0.53 |
| Bellows Keeper (1.85× size) | 5.00 | 0.72 |
| Pale Warden (1.85× size) | 4.00 | 0.47 |

- Life and damage multiply a stock enemy of the champion's level, then the dungeon's scale, which climbs from
  0.85× in room 1 to 1.15× at the boss. Damage is then 0.65× against a blade, 1.3× against a bow and 1.05×
  against a staff, and eased below level 30 (at level 10: 0.90× blade, 0.62× bow, 0.76× staff).
- Rooms: fight (weight 60; two waves, three past halfway), elite (18; one elite and a hound, always a boon),
  font (12; heals 35%, no fight), hoard (10; one hard wave, double obols). Room 1 is a fight, elites and hoards
  come after the first third, no font or elite twice running, the room before the boss is a font, and the boss
  is last. 1 door (20%), 2 (45%) or 3 (35%), never two alike.
- Rooms are hand-made floors (`engine/data.js`). Each dungeon's pool is its arena and six more in that look:
  open floor, central wall, colonnade, narrow hall (9.4 × 5.3 against the usual 10.2 × 6.9), ring around a pit
  or pool, and split floor. A run shuffles the pool by its seed, uses all seven before repeating, never shows
  one twice running and mirrors each draw half the time. The boss has a gate room of its own. Low walls and
  pits stop walking but not shots; plinths, columns and hearths stop both.
- Elite traits: Burning (blows burn for 40% over 3 s), Shielded (ward of 25% life), Frenzied (20% faster).
- Each dungeon has its own boss, with its own damage against each style on top of the above:

| Boss | Dungeon | Blade / bow / staff | At 60% life | At 30% life |
| --- | --- | --- | --- | --- |
| Gate Hound | I | 1 / 1 / 1 | The Pack Answers: two hounds | Unchained: 25% faster |
| Bellows Keeper | II | 0.88 / 1.45 / 1.35 | The Vents Wake: two flame vents on the room's trap spots, which spare him | White Heat: Slag Toss throws three |
| Pale Warden | III | 1 / 0.8 / 1 | The Lights Gather: two Grave Wisps | Unmoored: vanishes to open floor when the champion comes within 2.4, at most every 6 s |
- Life carries between rooms. A cleared room heals 15%. A room lasting 150 s is a fall.
- A boon follows a won room 30% of the time, +15 points for each room without one. Pick 1 of 3; rarity
  70 / 24 / 6, from an elite 45 / 40 / 15. A held boon comes back one rarity higher; Epic is not offered again.
- Half the pay is spread over the rooms before the boss and half comes with it. A fall keeps the XP and half
  the obols. Walking out by the stair, between rooms, keeps everything.
- Doors are on the arena floor, at the room's far side: one in the middle, two at the sides or all three. They stand
  barred through the fight. After the win and any boon the grates rise (0.6 s) and each shows its sign: blades
  (fight), crown (elite), basin (font), coins (hoard), and for the boss
  three heads, a hammer or a lantern. The first tap or keyboard focus on a door
  shows its creatures and what it gives, the second tap or Enter goes; the champion walks there (at most 1.2 s),
  through, and the next room opens. The stair on the near side walks out the same way. A run's first doors are on a
  bare stair landing; a font is a room of its own with the basin and its doors. With reduced motion the doors are
  open at once and nobody walks.
- A watched room plays at 1×, 1.5× or 2× (remembered apart from the save) and can be skipped in practice. It runs
  1.8× faster until the first blow lands. The champion walks in (0.45 s), and the boss
  gets a 2 s introduction. None of this changes the bout.
- In a bout with creatures (also `?preset=pack`) ordinary hits don't pause; a kill pauses 0.07 s and the last one
  plays in slow motion, longer for a boss. The camera leans in on the blow that ends any watched bout and eases back
  (not with reduced motion). Hits on one target within 0.2 s show as one number.
- In a bout with creatures the camera never jumps the zoom. An arrival is framed gradually over 0.7 s once it is out
  of the floor, and a dead creature is let go over 0.9 s. The camera pulls back fast (at most 160% of zoom a second,
  measured as its logarithm) and comes closer only after 0.8 s, at most 35% a second; differences under 8% are left
  alone, and no frame zooms more than 3%. It pans after the champion near an edge; only a blink can leave them partly
  off screen for a moment. A boss introduction eases back to the fight over its last 0.6 s.
- In every watched bout the mark where a blow lands shows its kind, and changes nothing else. A thrust or shot leaves
  a dot and a short streak; a mace, maul, hammer, flail, sling, staff or creature's crushing blow, a kick or a shield
  bash leaves a flat flash and dust at the feet; every other melee blow leaves a slash. A lunging or stabbing second attack
  (the war hammer's Spike too) marks as a thrust. Magic keeps its ring and burst. Heavy and critical marks are 1.4×
  as large, a glance's is smaller and grey.
- In every watched bout a struck body is thrown over its planted feet along the blow and comes back up, whatever it was
  doing: winding up, swinging, recovering or staggered. This is only drawn; the swing goes on, and no timing, reach or
  damage changes. A heavy blow or kick leans it up to 0.3 units per unit of height for 0.35 s, another melee hit 0.21
  for 0.3 s, a shot or spell 0.15 for 0.27 s, a glance or absorbed hit 0.09 for 0.23 s. Big creatures lean less by their
  size and bosses at 40% of that. The dashing, leaping and frozen don't lean.
- In every watched bout the killing blow throws the body off balance in the instant it lands: chest open, head back, arms
  flung, white flash. The pause after the blow holds that picture, and the fall (0.6 s of bout time, 1.8 s for a boss)
  goes on from there without the body coming up again. A creature is thrown over its feet along the blow into its own
  fall. Whoever dies of a wound or fire between blows sinks down from standing. Only drawn; no result changes.
- In every watched bout a melee blow is held up for most of its windup and then comes down, gathering speed, so that it
  arrives in the frame the blow lands. The fall takes the last 0.085 s of the windup with a two-handed weapon, 0.067 s with
  an axe, mace or hammer, and 0.05 s with a lighter one, a kick or a shield bash, never more than 35% of the windup.
  Shots, spells and creatures have none. Only drawn: windups, reach and hits are as before.
- In every watched bout the pale smear of a cut, backhand or whirlwind lies behind the swinger and everyone the blade
  could reach, creatures included, so no body or weapon is hidden by it; only a thin line along a blade's path crosses
  in front. The copies left by a dash or roll lie behind their owner. In a bout with creatures at most three copies
  show, none within 0.6 units of the body. Thrust streaks and impact marks stay on top. Only drawn; no result changes.
- In every watched bout the rings that spread over the floor (a maul's slam, a Dash-strike, a blink, a boon, a boss's howl)
  and the dust, chips and water kicked up from it lie under every body. Rings round a blow at chest height, blood, sparks
  and fire stay on top. Only drawn; no result changes.
- Each arena, and every Catacomb room in its look, has its own ground: curved flags and shallow water (temple), staggered
  rows of long stones, cinder drifts and iron grates (forge), diagonal flags mostly under turf (garden). Rooms have no
  grates, so only real flame vents look like vents. Only drawn: no ground slows, hurts or stops anyone.

| Boon | Common | Rare | Epic |
| --- | --- | --- | --- |
| Heavy Hand (damage) | +12% | +18% | +26% |
| Stone Skin (less damage taken) | 10% | 15% | 20% |
| Long Breath (max life, healed at once) | +15% | +22% | +30% |
| Grave Mending (more healing a room) | 8% | 12% | 17% |
| Giant's Bane (elite and boss life) | −12% | −18% | −25% |
| Ferryman's Favor (obols; not in practice) | +40% | +60% | +90% |
| Ember Stride (burn) | 40% | 60% | 85% |
| Storm Chain (arc) | 35% | 50% | 70% |
| Blood Thirst (heal) | 8% | 12% | 17% |
| Ash Ward (ward) | 8% | 12% | 17% |
| Red Fury (under half life) | +20% | +30% | +42% |
| Swift Shade (dashes) | +1 | +1, 15% faster recharge | +2 |

**In Lanternfall** (`delve.ts`):

- A run costs 2 Energy, shared with the Gloam (`energy.ts`), and never Bloodmarks. Dungeon I opens at level 5;
  II and III open when the one before is cleared.
- The shade's build and level are frozen at the top of the stair. The idle hunt goes on.
- XP and obols are banked room by room and paid once, when the run ends (cleared, fallen or walked out), with a
  journal line. XP is a share of the level the run began at. A fall halves the obols.
- Every clear also pays materials. The Flooded Stair gives 12 Iron scrap, the Furnace Galleries 24 Obsidian
  shards and the Pale Descent 36 Styx silt. If the Pack is full, collect them on the Catacombs tab one clear
  at a time. Walking out, falling and practice runs give no materials.
- The run is saved at every step. A room left while being fought is fought out from its seed when the
  Catacombs tab is next open, so leaving can't undo a loss. One run at a time.
- The save keeps the dungeons cleared, the most rooms passed in each, and the runs begun.
- Skip is offered in a dungeon already cleared. The tab gets a "!" when the Energy bar is full and no run is open.
- Pacing (`node tools/pacing.js`), a blade who spends every Energy here: level 50 on average on day 14.1, 12.1 and
  12.1 at 1, 3 and 8 visits a day, against 15, 12.9 and 13.3 without (seeds 1–8). Over 90 days (seed 7) level 100
  comes on day 73–74 against 83–88.

**Traps** (`TRAPS` in `rules/catacombs.ts`; run by `engine/sim.js`). Room 1 and the boss room have none (but see the Bellows
Keeper's vents and pools); every other
fought room has one or two different ones (half each), on spots rolled from the run's seed.

| Trap | Dungeons | Goes off | Warning, strike, rest | Champion / creature, share of max life |
| --- | --- | --- | --- | --- |
| Spike plate | all | stepped on (within 0.75 of its radius 1) | 0.7, 0.45, 2.5 s | 8% / 25% |
| Falling masonry | I | under a random fighter, radius 1.2; first after 2.5–5 s | 1, 0.35, 6 s | 10% / 25% |
| Flame vent | II | on a timer, radius 1.2; first after 2.5–5 s | 0.9, 0.6, 4.5 s | 9% / 22% |
| Forge pit | II, in the arena and ring rooms | a heavy blow throws someone against the rim | none, 0.4, 1 s | 6% / 15% |
| Bolt launcher | III | on a timer, a lane 0.7 wide from one wall, stopped by tall stone | 0.8, 0.3, 4.5 s | 9% / 22% |

- A trap hits everyone in its mark at once, past armor; a ward still soaks it. Dashing, leaping and arriving fighters
  are not hit. If the champion and the last creature die to one strike, the champion fell. A trap kill counts as a
  kill and can bring the next wave or end the room.
- A fighter within 0.9 of a mark rolls once to notice it (champions 80%, creatures 30%). One who does walks or dashes
  out, and beside it keeps fighting without walking in. Over 500 rooms the champion left 84% of the marks they stood
  in unhurt, creatures 64%.

### Techniques

Trained stats unlock techniques automatically. Charms improve combat ratings. The Shade screen links
to the icon tree with requirements and missing ranks. Technique effects apply in arena bouts. The idle
hunt still resolves from its formula, even when a bout is drawn for that hunt.

| Branch | Trained rank | Technique |
| --- | --- | --- |
| Attack | 25 | Sure Cut raises a glance from 25% to 40% damage once every 8 s. |
| Attack | 45 | Find the Gap adds 10% damage to your first clean hit in each opponent stagger. |
| Attack | 70 | Master’s Timing gives the next weapon attack 20% shorter windup after an evasive Dash, with an 8 s cooldown. |
| Strength | 10 | Heavy Hand adds 15% stance damage to heavy swings. |
| Strength | 25 | Follow Through trims 0.15 s of recovery after a clean heavy hit, with an 8 s cooldown. |
| Strength | 45 | Sunder adds 20% stance damage to blocked heavy hits. |
| Strength | 70 | Earthshaker adds 3.5 units/s of knockback velocity in the direction of a heavy blow that breaks stance. |
| Defence | 10 | Brace protects the shield from the first blocked hit that would damage it. |
| Defence | 25 | Steady Guard restores 5 energy on a block every 6 s. |
| Defence | 45 | Second Wind clears 25% of current stance when you first fall below 35% life. |
| Defence | 70 | Hold Fast cuts the first stagger's duration by 40%. |
| Ranged | 25 | Snap Draw gives the first shot within 2 s of a Dash 20% shorter windup. |
| Ranged | 45 | Pinning Shot slows a cleanly hit enemy to 62% speed for 1 s every 10 s. |
| Ranged | 70 | Deadeye adds 20% damage to a clean shot against a foe recovering from a missed melee attack, with a 12 s cooldown. |
| Magic | 25 | Ash Step discounts the first paid cast within 2 s of blinking by 25% mana. |
| Magic | 45 | Ward absorbs up to 10 damage from one hit within 4 s of casting, with a 12 s cooldown. |
| Magic | 70 | Echo repeats the first spell that damages a target for 30% damage once per bout. |
| Shield Bash | Strength 10 + Defence 10 | After blocking a nearby opponent, Bash costs 14 energy, can interrupt the opponent and has a 6 s cooldown. |
| Shield Bash | Strength 20 + Defence 10 | Driving Bash pushes 30% farther. |
| Shield Bash | Strength 10 + Defence 20 | Counter Bash gives the next melee attack 15% shorter windup after a clean Bash. |
| Shield Bash | Strength 30 + Defence 30 | Shieldbreaker adds 15% stance damage to the next clean melee weapon hit within 2 s of a clean Bash. |
| Shield Bash | Strength 45 + Defence 45 | Last Stand resets Bash's cooldown when you block below 30% life, once per bout when Bash is cooling down. |

Shields can block before the Bash unlock. Shield Bash requires a working shield and a drawn weapon that
allows it. The wizard's codex is a spellcasting offhand.

## The Gloam (PK, `pk.ts`)

- Opens at CL 10. New shades can't be raided for 72 h unless they attack first.
- **Energy:** each attack costs 1, and a catacomb run costs 2 of the same. You hold 6 at most and a point returns every 3 h, so it stops
  filling while you're away at the cap. Saves from the old daily grudges keep what was left.
- **Daily bonus:** the first Gloam visit each UTC day adds 2 Energy, which can lift you above 6 until
  it is spent (a shade's first day only starts the clock). Below 6 the wait for the next point goes on.
- You can only attack shades at your level or higher, and bots only raid you the same way
  (bracket is CL / 10, at least 4).
- Reward factor `1 + (their CL − yours) / (2 × bracket)`, between 1 and 1.5. A win pays 30% of
  the XP one level costs at your combat level, times the factor (their level counts up to
  `2 × bracket` above yours),
  and 10 Infamy times the factor.
- Winning takes 10% of their purse, at most `100 × their CL`. Losing costs 5% of yours, at most
  `100 × your CL`.
- Every attack Bloodmarks you for 12 h. While marked you can't bank, and a raid that beats you takes
  25% (cap `250 × CL`).
- **Target list** (`gloamTargets`): 12 shades: the 9 nearest by combat level, up to
  3 Bloodmarked ones within two brackets, then the next nearest. No more than 3 are marked unless there
  aren't enough others.
- Beating a Bloodmarked rival takes 15% of their purse, at most `150 × their CL` (XP and Infamy are
  unchanged), and still marks you. A marked rival loses less than a marked you: see the plan §5.4–5.5.
- Each target lists, on tap, its primary weapon, shield and armor with stats. A secondary weapon or charm is
  never shown with stats (it would be on the model only). Bots carry neither yet.
- **Alone or with your Sworn:** once you have a Sworn, a switch over the target list attacks 2v2: you
  and your Sworn against the target and their stand-in Sworn (CL − 5, gear a tier down). Your own Sworn
  can only be attacked alone. The choice lasts until the app is reloaded.
- A 2v2 win, from the list or the ladder, pays you 60% of the obols; XP and Infamy are unchanged.
- Each target shows your record over 8 practice bouts, or 4 in 2v2 (`odds.ts`), in the same line-up as
  the attack but on other seeds.
- **Order** (`rankRivals`): lowest level first while the trial bouts run, then once by expected take
  (win share × obols won − loss share × obols lost), ties by expected XP (win share × XP). It holds
  until the shades on the list or Alone / With your Sworn change; your own Sworn goes last in 2v2. The
  best three show until Show all. If no rival is beaten in more than a quarter of the trial bouts, a
  warning links to the Pack. Your Sworn, the Ladder and Raided start folded.
- **Vault:** gold there can't be taken. Deposits cost 1%, withdrawals are free.
- **Raids** (`raid.ts`): bots attack you as time passes, including while away. Expect about one a day, and
  two or three while Bloodmarked. A UTC day holds at most 3, or 6 while marked.
  - Only a bot at your combat level or below, and within two of its own brackets of you, raids. If none is,
    the 20 nearest below do (more if they tie).
  - Each bot spends `4 × aggression` grudges a day. A grudge lands on you with chance
    `1.2 × (2.2 if marked) × purse sway ÷ the grudges a day of the bots in reach`, at most 1. The sway is
    `1 + 0.2 × (your purse − theirs) / (both)`, from 0.8 to 1.2. An empty purse is never raided.
  - The bots in reach are counted at the start of the UTC day. A low combat level in an old world can have
    so few that most days are quiet. `node tools/raids.ts` in `idle/` prints the raids a day.
  - Driving one off pays obols and 3 Infamy. The last 10 can be rewatched. Each raid keeps the winner's share of life left;
  the away report offers the closest decided raid to watch first.
- **Ladder** (`ladder.ts`): top 10 for 1v1 and 2v2; beat the holder to take the rank. 2v2 needs a
  Sworn recruited from the bots.

## Cinder Pit (`pit.ts`)

Wager on two fighters near your level. Odds come from 24 trial bouts with a 10% house cut; a side
that would pay under 1.05 takes no bets. A win returns stake × odds rounded down, stake included, and a draw
returns the stake; the Pit shows the returned total, the profit and both boons' effects before the bet. Each card is the most evenly matched of 32 candidate pairs by the idle
formula (about 26% of cards were still one-sided in sim trials; 62% with a single draw). Maximum stake `50 × level` (at least 10). Free viewing is allowed.

## World and interface

- 240 bot shades climb the same curve and fill the highscores and the Gloam (`bots.ts`).
- Away report on return (`away.ts`): time away, then the signed net change in obols and the purse before
  and now, split into the hunt, sales from a full Pack, raids, a run lost in a fall (which can include obols
  won before the absence) and anything since you returned. Absences merged before you close the report
  count from the first. Then levels, finds with a rarity (legendary, epic, rare), kills and XP. Other loot is
  folded, raids by one rival are folded with their net obols, and the report ends with up to three links: stat points to spend, a quest or story step ready, a better hunt, full
  Energy (Catacombs from level 5 with no run open, else the Gloam).
- Moments in the open game (`moments.ts`, `ui/Moments.tsx`): a level shows a 3 s banner under the app bar with the
  points or where the preset spent them, and any technique, Dash or weapon metal those points opened; tapping it
  opens Shade. A new shade's first weapon gets a small banner that opens the item. A find with a rarity from a
  hunt opens a card with its art, lore and Equip. One at a time, levels first and merged; more than 3 finds
  waiting show the best and count the rest. Nothing for an absence over 90 s or a catch-up with raids (the away
  report tells those). They wait while a watched bout or another overlay, a Catacombs run, the tour or the menu
  is open. `?moments` shows samples without touching the save.
- "!" marks in the game menu and on the start screen show what is new (`seen.ts`).
- Fight Sim (`fight.html`): free 1v1 and 2v2 bouts. `?dev` shows the art-comparison links.
- Encyclopedia and an optional tutorial.
- One save on the device, no server. A save code (`AO1.` plus the save as base64) moves it between devices; importing replaces the save and stops autosave until the page reloads (`saveCode.ts`).
- A backup copy of the save is renewed at most once a day when the game reads it. A save that can't be read offers that copy, a save code, copying the damaged text, or starting over (asks first). The game asks the browser to keep its storage. Deleting a shade deletes the backup.
- From level 10, Hunt shows a save code note until it is dismissed or a code is copied, then not again for 14 days (`saveSafe.ts`).
