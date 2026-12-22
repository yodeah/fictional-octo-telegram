# The Catacombs: design

A roguelike run mode for Ash & Obol, planned 2026-12-22 against `0e92ba6`. **Built so far: the creature art,
packs, waves and boss phases in the sim (`fight.html?preset=pack`), the run rules (`rules/catacombs.ts`) and the
practice mode (`#catacombs`) with its staged fights, boss spells shuffled rooms and doors on the map, and the
Lanternfall tab (`#grind/catacombs`) with Energy and rewards.** [catacombs-build.md](catacombs-build.md) is the step-by-step build guide, with the current
status and the prompt for the next agent. When a part ships, `docs/mechanics.md` takes over its numbers.

## The mode in one paragraph

Your champion goes down into the catacombs under the arena and fights through 5–15 rooms on their own.
You make the choices between fights: which of 1–3 doors to take, which of 3 boons to accept, and
whether to walk out with your loot or risk another room. Life carries over from room to room. A boss
waits in the last room. There are three dungeons, each harder and longer than the one before.

**Why a player comes back:** a run costs Energy, lasts 2–5 minutes, never repeats, and ends either in a
boss kill or in "one more room and I had it".

**Premise.** The dead built downward, looking for a way out. Every stair ends at a barred gate with a
keeper that lets nobody through, but through the bars there is, for a moment, daylight.

![A pack in the Drowned Temple, from the prototype](catacombs/pack.jpg)

## Decisions

| Question | Decision | Why |
| --- | --- | --- |
| What is "the online mode"? | Lanternfall (`#grind`), the persistent game | There is no server. Everything runs in the browser |
| Where is it? | A **Catacombs** card beside Fight Sim on the home page, and a **Catacombs** tab in Lanternfall | The card is for free testing. The tab is the real mode |
| Who fights? | Home page: a character selector. Lanternfall: your shade | See "Two ways in" |
| Cost | **2 Energy** in Lanternfall, free from the home page | Shares the Gloam's Energy (6 max, 1 back every 3 h), so a full bar is three runs or a mix of runs and raids |
| Input during fights | None | Fights stay fully idle (`ideas.md`) |
| MVP monsters | Ash Hound, Grave Wisp, Tomb Brute, and a boss for each dungeon | One melee-only boss for all three was dull |

## Two ways in

- **Practice** (`#catacombs`, from the home page). Pick a champion, a level (10, 30, 60 or 90) and any
  dungeon, all unlocked. No Energy, no rewards, nothing written to the save. The champions are Varro
  (gladius and scutum, with the gladius raised to a sword's damage), Cassian (bow) and Livia (staff), built with
  `sampleShade()` (`practiceChampion()`), plus **your shade**
  if this device has one.
- **Lanternfall** (`#grind/catacombs`). Your own shade and gear, 2 Energy a run, real rewards. Dungeon I
  opens at level 5; II and III open when you clear the one before.

## A run

```
choose champion → choose dungeon → ROOM → boon? → DOORS → ROOM → … → font → BOSS → result
                                     ↑                │
                                     └── or walk out ─┘
```

### Dungeons

| | Rooms, boss included | Creature scale | Setting |
| --- | --- | --- | --- |
| I · The Flooded Stair | 5–7 | 0.74 | Drowned Temple |
| II · The Furnace Galleries | 8–11 | 0.92 | Molten Forge |
| III · The Pale Descent | 12–15 | 1.13 | Elysian Garden |

Enemies match the champion's level. Inside a dungeon the scale also climbs from 0.85× in the first room
to 1.15× at the boss. Life carries over, so length is difficulty too, but III also pays more boons, so it
needs the highest scale.

### Rooms and doors

The dungeon's length is rolled at the start. After each room the game offers the next doors, and each
door shows what is behind it: the room type and its creatures.

| Room | What happens | Weight | Limits |
| --- | --- | --- | --- |
| Fight | 2 waves (3 in the second half) | 60 | Room 1 is always a plain fight |
| Elite | A champion creature with an escort; **always gives a boon** | 18 | Not in the first third, never twice running |
| Font | No fight. Heals 35% of life | 12 | Never twice running |
| Hoard | One hard wave, double obols | 10 | Not in the first third |
| Boss | The Gate Hound | — | Always the last room |

- Number of doors: 1 (20%), 2 (45%), 3 (35%).
- Doors offered together are always different types, or fights with different creatures.
- The room before the boss is always a font, behind a single door, so every boss fight starts fair.
- Everything comes from the run's seed, so reloading never rerolls a door, a boon or a fight.

### Room layouts

Built the way Hades does it: **rooms are made by hand, the run shuffles them.** Nothing is generated tile by tile.

- Each setting has a pool of at least 6 room templates: floor size, obstacles, trap spots and up to 3 door spots.
- A run draws from the pool by its seed and never shows the same template twice in a row, or again until the
  pool is used up.
- Each draw is varied by the seed: mirrored or not, which trap spots are armed, the dressing on the floor, and
  where creatures climb out.
- Elite, hoard, font and boss rooms have their own look, so you know where you are.
- Built in C6: seven floors a setting. Fighters start on the left and right, so no floor puts stone there.

### Doors on the map

The doors are part of the room, not a screen of cards.

- 1–3 doors stand in the far wall. They are barred while anything is alive.
- When the room is cleared (and the boon, if any, is taken) they grind open. Each shows a sign for what is
  behind it: blades (fight), crown (elite), basin (font), coins (hoard), the keeper's head (boss).
- You tap a door. The champion walks to it and through, the screen fades, and they walk in on the other side.
- The stair you came down stays on the near side: tap it, and tap again, to walk out.
- The first tap on a door shows its creatures and what it gives, the second enters. Keyboard and screen
  readers get the same choices as ordinary buttons.

### Traps

Traps are part of the room and hurt **whoever is in them**, champion or creature.

| Trap | Where | How it goes off | Warning | Champion / creature damage, share of max life |
| --- | --- | --- | --- | --- |
| Spike plate | all | someone steps on it | plate sinks and glows, 0.7 s | 8% / 25% |
| Falling masonry | I | at random, under a random fighter | shadow and dust ring, 1.0 s | 10% / 25% |
| Flame vent | II | on a timer | grate glows, 0.9 s | 9% / 22% |
| Forge pit edge | II | knocked into it | the pit itself | 6% / 15% |
| Bolt launcher | III | on a timer, a straight line | line on the floor, 0.8 s | 9% / 22% |

- Built in C6b; the numbers are in `mechanics.md`. Traps did not move the clear rates out of their bands.
- Fights stay idle, so **the champion dodges, not you**: they see a warning and step or dash out about 8 times in
  10. Creatures manage it about 3 times in 10, so traps mostly work for the champion.
- Where a trap strikes and whether a fighter notices are rolled from the bout's seed: surprising, but a reload
  never changes it. A knockback or kick into a trap is the good moment to watch for.
- No trap in the first room, at most 2 armed in a room, and in the boss room only what the boss makes.

### Bosses and their spells

Every boss has a close attack and at least three spells, so standing back is never safe. Every spell has a
warning on the floor that the champion can dodge, on the same rule as traps. Phases add or speed up spells.

| Boss | Close | Spells | Phases |
| --- | --- | --- | --- |
| **I · The Gate Hound** (three-headed dog) | Maw | **Dread Howl**: a wide ring; anyone caught flees for 1.2 s. **Three-Head Fire**: a fan of three fireballs. **Gate Leap**: jumps onto a marked circle | 60% calls hounds, 30% chains snap: faster, and the fire fan leaves burning floor |
| **II · The Bellows Keeper** (a furnace-bellied smith) | Hammer | **Slag Toss**: lobbed molten iron that leaves a burning pool. **Stoke**: lights every vent in a marked line. **Hot Chain**: drags the champion in | 60% the vents run on their own, 30% throws three pools |
| **III · The Pale Warden** (a hooded keeper with a lantern staff) | Staff | **Grave Light**: slow soul bolts that follow. **Judgement**: pillars of light on marked spots. **Cold Gaze**: a cone that roots for 1.0 s | 60% calls wisps, 30% blinks away when rushed |

- The scare (flee) and the root can't hit the same champion twice within 8 s, and damage taken during either is
  unchanged, so they make tension rather than a free kill.

### Boons

After every room you win there is a **30% chance** of a boon: pick 1 of 3.

**One addition to the brief:** each room without a boon adds 15 points to the next roll, and a boon
resets it to 30%. At a flat 30%, a run with four rolls ends with no boon at all 24% of the time, and the
roguelike part of the mode never happens. Set `DRY_STEP` to 0 to go back to a flat 30%.

| Boon | Common | Rare | Epic | Where it works |
| --- | --- | --- | --- | --- |
| Heavy Hand | +12% damage | +18% | +26% | rules |
| Stone Skin | take 10% less | 15% | 20% | rules (lowers monster power) |
| Long Breath | +15% max life, healed at once | +22% | +30% | rules |
| Grave Mending | heal 5% more after each room | 8% | 12% | rules |
| Giant's Bane | elites and the boss have 12% less life | 18% | 25% | rules |
| Ferryman's Favor | +40% obols | +60% | +90% | rules |
| Ember Stride | first blow after a dash burns for 40% | 60% | 85% | engine, exists |
| Storm Chain | every third clean blow arcs for 35% | 50% | 70% | engine, exists |
| Blood Thirst | heals 8% of damage dealt | 12% | 17% | engine, exists |
| Ash Ward | start each room with a ward of 8% of life | 12% | 17% | engine, exists |
| Red Fury | +20% damage under half life | 30% | 42% | engine, exists |
| Swift Shade | +1 dash | +1, 15% faster recharge | +2 | engine, exists |

- Rarity odds: 70 / 24 / 6. Elites roll 45 / 40 / 15.
- The three offers are always different. A boon you already hold can come back one rarity higher and
  replaces the old one. An Epic boon is not offered again.
- In practice mode Ferryman's Favor is left out, because there are no obols.

### Healing, losing and walking out

- Each cleared room heals 15% of max life.
- **Walk out** at any door screen: keep everything.
- **Fall:** keep the XP and half of the obols. The Energy is spent either way.
- A room that lasts 150 s counts as a fall. None of the modelled fights came near it.

### Rewards (Lanternfall only)

| | Whole run, share of XP to the next level | Obols, × `goldPerKill(level)` |
| --- | --- | --- |
| I | 2% | 12 |
| II | 3% | 25 |
| III | 4% | 45 |

Half is spread over the rooms before the boss and half is paid for the boss. The plan began at 40 / 60 / 80%.
With four or five runs a day that brought level 50 far more than 10% sooner in `tools/pacing.js`, so the XP was
cut to a twentieth (stage C7). At the new figures a run pays much less XP than the Gloam: two won attacks pay 60% of
a level or more. Whether that is worth 2 Energy is a question for C8. First-clear trophies come after the MVP.

## Making it fun to watch

The player only watches the fights, so this section matters as much as the rules.

1. **Many weak enemies, not a few strong ones.** The champion should win most exchanges and drop
   something every 4–6 seconds. A room should last 15–30 s and the boss 40–70 s.
2. **Waves overlap.** The next wave climbs out of the floor when one enemy is left, so a room has no
   dead air. No more than 6 creatures live at once.
3. **Entrances.** A ring of dust and light marks the spot for 0.5 s, then the creature bursts up.
4. **Kills have weight.** A small pause on each kill, a slow-motion beat on the last one in the room, and
   a rising kill counter. Ordinary hits don't pause in a pack, or the fight stutters.
5. **Boons are visible.** Every trigger has its own color and effect, so a build looks different by room 8.
6. **The boss gets an introduction.** 2 s: the camera closes in, its name appears, it makes itself heard. Its
   spells and phases are in "Bosses and their spells".
7. **The champion stays readable.** Their life sits in a fixed bar at the top. Creatures get a thin bar
   only once they're hurt. The boss has a wide bar at the bottom.
8. **Near-misses are named.** The result screen says how close it was: "The Gate Hound had 8% life left."
9. **Speed** 1×, 1.5× and 2×, remembered. Skip works in practice, and in Lanternfall once you have
   cleared that dungeon.

## Monsters

![Creature poses beside the murmillo, from the prototype](catacombs/creatures.jpg)

These are real frames from the game's own sprite baker, so they share its ink, shading and rim light.
The finished drawings are in `idle/public/engine/monsters.js`; the pictures here show the older prototype.

| Creature | Role | Attack | Life | Damage | Look |
| --- | --- | --- | --- | --- | --- |
| Ash Hound | swarm, comes in twos and threes | Fangs: quick, short lunge | 0.20 | 0.25 | Burnt hide, bare skull muzzle, embers behind the ribs |
| Grave Wisp | keeps its distance | Cold spit: slow bolt | 0.24 | 0.26 | Floating skull trailing blue fire |
| Tomb Brute | slow, heavy, easy to read | Fists: wide slam with a long windup | 0.45 | 0.37 | Hunched body of grave slabs with a green lantern in its chest; the headstone on its back reads D M |
| Elite | any of the above, 1.35× size | the same, plus one trait | 0.85 | 0.54 | Gold rim light and a burning crown |
| **Gate Hound** | boss, about 1.85× size | Maw: heavy bite, and the three spells above | 3.40 | 0.53 | Three heads, broken gold collars, purple rim light |

Life and damage multiply a stock enemy of the champion's level (`enemyFighter`). The dungeon's scale
then multiplies both. Elite traits: **Burning** (its bites burn), **Shielded** (a ward worth 25% of its life) or
**Frenzied** (20% faster).

![The boss in the Molten Forge, from the prototype](catacombs/boss.jpg)

## What was measured

`node tools/catacombs.ts` in `idle/` plays whole runs on the real rules. 200 runs for each figure, sample
champions with their path's gear, the simple door and boon policy described in the tool. Measured with the room
pool (stage C6).

| Clear rate, level 10 / 30 / 60 / 90 | Blade | Bow | Staff | Target |
| --- | --- | --- | --- | --- |
| I | 91 / 86 / 90 / 88% | 82 / 91 / 86 / 83% | 81 / 91 / 84 / 77% | 80–95% |
| II | 70 / 55 / 55 / 56% | 63 / 61 / 60 / 60% | 55 / 66 / 63 / 53% | 40–65% |
| III | 33 / 24 / 27 / 20% | 34 / 32 / 26 / 24% | 42 / 38 / 32 / 27% | 25–50% |

- Measured again with traps (stage C6b): nothing moved by more than about 6 points. III for a blade at level 90 (20%)
  and a bow at level 90 (24%), and I for a staff at level 90 (77%), are now just outside. Left for C8.
- The varied floors moved II up for a blade and down a little for a bow and a staff, so it sits closer to its
  target than before. Left outside: II for a blade at level 10 and III for a blade at level 30. Left for C8.
- The median boss fight is 38–45 s for a bow, 44–51 s for a staff and 43–61 s for a blade (40–70 s wanted).
- At level 30 the champion gets out of most floor warnings they notice; Three-Head Fire catches them most often.
- The 2.5% a second damage rise after 45 s still counts from the start of the bout, so most boss fights now reach it.
- **Balance sits on a cliff.** A few percent of creature damage moves III by ten points. Change one number at a
  time and use 200 runs before believing a difference under 10 points.
- **Creature damage differs by champion.** A bow takes the most (1.3×) because creatures rarely reach it, a blade
  the least (0.65×). Low levels are eased, the bow most.

- **With the three bosses (stage C6d),** 100 runs each, levels 10 / 30 / 60 / 90:

| Clear rate | Blade | Bow | Staff | Target |
| --- | --- | --- | --- | --- |
| II | 77 / 58 / 54 / 54% | 54 / 73 / 61 / 57% | 38 / 53 / 52 / 59% | 40–65% |
| III | 60 / 42 / 35 / 33% | 46 / 31 / 29 / 26% | 43 / 34 / 30 / 31% | 25–50% |

  Outside the targets: II for a blade at level 10, a bow at level 30 and a staff at level 10. The median Keeper or
  Warden fight is 55–66 s for a blade, but 34–47 s for a bow and 37–47 s for a staff, some just under the 40 s
  wanted. Left for C8. I is unchanged by C6d.

**Drawing cost.** A creature frame takes 3–4 ms to paint once with software drawing, then comes from the cache.
Six fighters needed 281–409 cached frames of the 1,400 allowed. Speed on a real phone is **not measured**;
stage C5 checks it.

**What the prototype got wrong,** and the build must fix: health bars pile up far above their owners,
the boss hides the champion, and all creatures carry the blue team ring and dash pips.

## Research notes

| Source | What we take from it |
| --- | --- |
| [Hades: chambers and paths](https://saschb2b.github.io/game-mechanics/games/hades/chamber-and-paths) (a fan analysis) | Doors show their reward before you choose. Rooms are made by hand and the game shuffles their order, creatures and rewards |
| [Slay the Spire: map generation](https://slaythespire.wiki.gg/wiki/Map_Generation) (community wiki, marked unfinished) | A fixed skeleton with random filling: easy first floor, a guaranteed rest before the boss, set odds per room type |
| [Slay the Spire map guide](https://kosgames.com/slay-the-spire-map-generation-guide-26769/) | No elites or rests early, and never two in a row |
| [Hades: boons and gods](https://saschb2b.github.io/game-mechanics/games/hades/boons-and-gods) (the same fan analysis) and a [boon rarity guide](https://www.dbltap.com/posts/hades-boon-rarity-guide-to-standard-and-special-boons-01ek30qqebzt) | Pick 1 of 3, with rarities. Read as search excerpts only |
| [Order Automatica launch notes](https://newbeings.itch.io/order-automatica/devlog/415200/launch-version-feedback-and-plans) | Players of automatic battlers complained about unclear information and too much randomness, and wanted speed controls |

| [Hades wiki: Tartarus](https://hades.fandom.com/wiki/Tartarus), [Elysium](https://hades.fandom.com/wiki/Elysium) (search excerpts) | Spike plates fire after a short delay and hurt enemies far more than the player; dart traps go off from pressure plates; crossbows fire on a timer |
| [Hades II Infernal Beast guide](https://rogueranker.com/cerberus-hades-2/) and [another](https://www.thegamer.com/hades-2-how-to-beat-infernal-cerberus-boss-strategy/) (search excerpts) | Its Cerberus is more than a biter: fireballs, a roar that summons, a pull, a leap, and fire breath after half life |

Supergiant has no published document on any of this that we read, and the Hades wiki refuses automated
readers, so the Hades points rest on fan sources and search excerpts. Every number above is ours.

## After the MVP

In rough order of value: first-clear trophies as named uniques, pair boons
(holding Ember and Storm unlocks a stronger third), a cursed door (a penalty for a better boon), a
daily shared seed with a best-run board, and ranked depths past III.
