# Fights in 3D, in the real game

How the showcase's 3D fighters replace the game's 2D arena, a piece at a time. Written 2027-01-01 against `2db719c`. The first step is in the game.
What is done and what comes next is in the [progress log](game-3d-progress.md). How subagents build what is left of stages 2 and 4 is in the [parallel plan](game-3d-parallel-plan.md).

It carries out two decisions of the user's: fights are [real-time 3D only](../AGENTS.md#arena-art-direction) (2026-12-28), and the move **starts with the models we have**,
goblins and weapons first, plus a rusty version of Varro's sword. New models come gradually after that (2027-01-01).

It covers fights only. Hunt lists, item pictures, menus and the Workshop stay as they are.

## The idea

**A fight is shown in 3D as soon as everybody in it can be. Otherwise it stays in the 2D arena.** One table decides that from weapon, shield and enemy. Every new model adds a row, and
the game works at every step in between.

**Hunts come first.** What a hunt pays follows formulas, and its fight is only a picture of that (`rules/huntBout.ts`). So 3D hunts cannot break balance, odds or saves.
Fights that decide something (Cinder Pit, the Gloam, raids, quest fights) come later, as they need shared rules.

| Stage | What the player gets | New models |
| --- | --- | --- |
| [1](#stage-1--the-first-hunts) | The first hunts in 3D: a rusty sword against shades, goblins and skeletons | none, one recolor |
| [2](#stage-2--everything-we-already-have) | Every weapon and enemy we already have a model for, and a color for every metal | a woman's body for the creator |
| [3](#stage-3--fights-that-count) | The Pit, the Gloam, raids and quests in 3D | none |
| [4](#stage-4--new-weapons-armor-and-enemies) | Bows, spears and the rest, armor, more enemies | yes, one batch at a time |
| [5](#stage-5--catacombs-and-goodbye-to-2d) | The Catacombs and the Fight Sim in 3D; 2D goes | six creatures, rooms |

## What we have

| | In 3D today |
| --- | --- |
| The player | The creator's gladiator: six skin tones, four hairstyles, vest, bracers, sandals, helmet. A man's body only |
| Weapons he can hold | Sword, axe, flail, war hammer, sword and dagger, heavy crossbow |
| Shields | Varro's tall one, Astrid's and Drusus's round ones, with sword, axe or flail |
| Simple enemies | Goblin, skeleton, lesser demon. They share one skeleton and one list of blows, so they fight alike |
| Named fighters | Varro, Brutus, Astrid, Kalypso, Drusus, Cassius, Corvin, Isidor, Azramel |
| Arena | The lava arena, and Skull Gate for the Molten Forge |

Measured on 2027-01-01, on a Mac:

- **The length fits.** Six bouts of sword and round shield against a goblin lasted 9.9 to 14.3 s. Hunt fights last 10 to 20 s from the Shade Reaver up, so the blows can play at nearly
  their own speed. Only the first ten kills are shorter, at most 4 s, and the first blow lands after about 1.9 s: that enemy has to fall to the second blow.
- **Working out a bout without drawing it takes 10 to 32 ms.** Trying many to find one that fits has to happen in the loot and rest pause, not in one go.
- **Download for stage 1: about 6.8 MB** compressed (models 5.7, arena 1.0 in its phone version, scripts 0.1). In each weapon's file, 0.6 to 1 MB is the
  original owner's body, which nobody sees on the player. Loading only the motion brings it to about 4.7 MB.
- **Not measured: a real iPhone.** That is the one thing that could change this plan.

## Before stage 1: one look on the iPhone

Open [Varro against the goblin](https://yodeah.github.io/fictional-octo-telegram/idle/showcase.html?bout=sword-goblin&view=3d), let two fights play and read the numbers under the arena.

- **50 fps or more:** go on as planned.
- **30 to 50:** go on, but 3D stays a switch that starts off, and speed comes before stage 2.
- **Under 30:** stop after the two showcase steps and work on speed first.

## Stage 1 · The first hunts

Only models we have. In this order, each one playable and live by itself.

| # | Step | Issue |
| --- | --- | --- |
| 1 | **Rusty sword.** Varro's blade in rust, to choose in the showcase | [281](../issues/281-rusty-sword-look.md) |
| 2 | **A sword without a shield.** New gladiators own no shield, and every sword set comes with one today | [282](../issues/282-sword-without-shield.md) |
| 3 | **3D in the hunt window,** behind a switch "3D fights", against the Restless Shade and the Shade Reaver | [283](../issues/283-hunts-in-3d.md) |
| 4 | **Goblin and Skeleton** as new enemies of the Drowned Temple | [284](../issues/284-goblins-in-the-temple.md) |
| 5 | **The rusty sword in the game.** You wake with it in your hand | [285](../issues/285-wake-with-a-rusty-sword.md) |

After this, the temple hunts of levels 1 to 8 are in 3D for anyone with a sword. The Bone Archer (level 10) and everybody with a bow or a staff still fight in 2D, and so do women and nonbinary shades, whose body comes first in stage 2.

### The rusty sword is a recolor

Every corner of a 3D model carries its own color and how metallic it is, and the creator's packs list the blade, guard and grip as separate pieces. So rust is painted on as the sword loads, the
way skin tones are (`tint` in `live-creator.js`): no Blender, no new file, no download. The skeleton's old iron already has a recipe to copy (`RUST`, `IRON` in `tools/gladiator/skeleton.py`):
orange-brown patches over grey iron, dull where the rust is thick.

Written as a list of **finishes**, with rust as the first. The game's eight metals, Bronze to Lantern-gold, become eight more lines in stage 2.

### Who stands in for whom

Only looks. Numbers, names and drops stay those of the real item.

| In the game | In 3D for now |
| --- | --- |
| Sword | Varro's sword and his moves |
| Round shield, buckler | Astrid's round shield |
| Scutum, kite and tower shield | Varro's tall shield |
| No armor | The rag |
| Any armor but plate | Leather vest, bracers and sandals, until that armor is modelled |
| Any helmet | The creator's helmet, until that one is modelled |
| Skin and hair | The same tones and styles, color for color |
| Any other weapon, the codex | No stand-in: the fight stays in 2D until stage 2 or 4 |
| A woman or nonbinary shade | Her own body, and one between the two, since 2027-01-01 |
| Restless Shade, Shade Reaver | The creator's figure, ash pale, with axe and round shield |

Weapons get no stand-ins, as an axe that is drawn as a sword would be a lie. Armor does, so that putting on better armor never throws you back to 2D.

### How it fits together

- **One player for both pages.** What plays a 3D bout sits in the showcase's page script today (`draw`, `tell`, `advance` in `showcase.js`). It moves into a script of its own that the
  showcase and the game both use. The showcase must play the same bouts as before.
- **The table** lives in `rules/` as plain data with tests: a fighter of the game goes in, a 3D figure or "not yet" comes out.
- **Loaded when needed.** The 3D scripts, models and arena load with the first 3D hunt. Meanwhile the 2D fight runs. They stay out of what the app installs, and what has been
  loaded is kept for playing offline. Today `vite.config.ts` keeps `showcase*`, `live*` and `models/` out of both.
- **One arena at a time.** The renderer knows one canvas and one stage, chosen once. It has to be able to change between the game's maps and the lava arena, as a watched 2D bout can open over a 3D hunt.
- **Timing.** The enemy's life in the picture is chosen so that he falls when the kill lands, at 0.9 to 1.15 times normal speed. The 2D version stretches up to 2.5 times, which would ruin the blows.
- **Ways back to 2D:** no WebGL 2, a failed download, a device that stays slow on the lowest detail, or the switch. Nobody ever sees an empty window.
- **Battery:** the hunt window already hides after five kills. 3D draws nothing while it is hidden, covered or in the background.

**Stage 1 is done when** a new player on an iPhone goes from waking up to level 8 with sword and shield and sees every hunt in 3D, at 50 fps or more, with the same XP, loot and timing as in 2D.

## Stage 2 · Everything we already have

Still no new fighters. Each line is its own release.

1. **A woman's body** for the creator, so that no player is left in 2D for it. Nonbinary shades get the build they have in 2D, between the two. **Done on 2027-01-01,** on all nine rigs.
2. **A finish for each of the eight metals,** so that a better sword looks better.
3. **More weapons for the player,** one a release: axe, flail, war maul, heavy crossbow and crossbow.
4. **Enemies we have a figure for:**

   | Enemy | Level | Figure |
   | --- | ---: | --- |
   | Drowned Centurion | 23 | Varro |
   | Ember Cultist | 30 | Isidor |
   | A lesser demon, new | about 32 | Lesser demon |
   | Forge Thrall | 37 | Brutus |
   | Slag Marksman | 51 | Cassius |
   | Chained Gaoler | 70 | Drusus with the tall shield |
   | Pit Champion | 90 | Varro in his finest |

   Corvin and Azramel stay out of the hunts. They are worth a boss fight or a quest of their own.
5. **Three enemies that fight differently.** Goblins quick and frail, skeletons stubborn, demons heavy: first by pace, health and which blows they like, later with blows of their own.
6. **3D on by default** where the device is fast enough, once stage 1 has held up on the iPhone.

## Stage 3 · Fights that count

The rules come first: [277](../issues/277-attributes-in-the-rpg.md) has the open questions, above all how ten attributes come out of five trained stats. Suggested there: the player keeps
training his five, and the rest follow from level, armor and weapon, without a change to the save.

Then, in this order, as each is less forgiving than the one before: watched hunts and demos, quest fights, the Cinder Pit, the Gloam and raids.

- A bout must come out the same for everyone with the same seed, drawn or not, and the odds shown must come from the same rules (`odds-worker.js`).
- The Gloam asks for up to 96 practice bouts at once. At 10 to 32 ms each on a Mac that is one to three seconds, and more on a phone.
- Levels, metals, techniques, signature effects and blessings must all count in 3D before a stake rides on it.

## Stage 4 · New weapons, armor and enemies

The game has 25 arena weapons, and every named weapon moves like one of them. Twelve sets of moves cover them all, and seven of those exist. The ones in bold are new:

| Moves | Weapons | New work |
| --- | --- | --- |
| Varro's | Sword, gladius, khopesh, sica, rapier | New blades; the rapier wants thrusts of its own later |
| Astrid's | Axe, mace, war hammer | New heads |
| Drusus's | Flail | none |
| Brutus's, Corvin's | War maul; greatsword, falx | The falx blade; both on the creator's body |
| Cassius's, Isidor's | Crossbow, heavy crossbow; staff | The light crossbow; Isidor's moves on the creator's body |
| **Bow** | Repeating bow, longbow, composite bow | Done: a shooter of his own (`bow.cjs`, `bow.py`) |
| **Spear** | Spear, trident, tide lance, pilum | New moves and a throw |
| **Glaive** | Crescent glaive | New moves |
| **Katar** | Katar | New moves |
| **Bare hands** | None | Done: a boxer of his own (`fists.cjs`, `fists.py`) |
| **Sling** | Sling | New moves |

**Since 2027-01-01** every weapon but the sling has a figure in the hunts: bows, and since 2027-01-02 bare hands, with moves of their own, the others made from pieces there are (`engine/live-forge.js`). Spear, trident, tide lance and glaive borrow Corvin's
two-handed moves and the katar Varro's, so the new moves above are still worth making.

**In the order players miss them.** First the staff and the bow, as two of the three paths start with them and stay in 2D until then. Then the spear set (four weapons, two enemies), the
greatsword, the glaive, and last katar and sling.

**Armor:** plate is there since 2027-01-02. Scale, robes and leather are next, each in the eight metals where it has them. The other sixteen follow by how early they drop. Helmets the same way.

**Arenas:** the Molten Forge has Skull Gate since 2027-01-02. The lava arena serves the other two zones until they have their own: first the Drowned Temple, as everybody starts there, then the garden.

## Stage 5 · Catacombs and goodbye to 2D

The six creatures (Ash Hound, Gate Hound, Grave Wisp, Tomb Brute, Bellows Keeper, Pale Warden) each need a body, a skeleton and moves of their own, and the rooms need doors, traps and waves
in 3D. This is the largest stage and gets a plan of its own. The Fight Sim and the technique demos move with it.

The 2D arena goes only when nothing uses it any more **and the user says so**.

## Choices made here, easy to change

| Question | Chosen | Instead |
| --- | --- | --- |
| How do you get the rusty sword? | You wake with it, and the first kill still drops the Bronze sword | You wake bare-handed and the first kill drops the rusty one. Since bare hands have moves, that fight would be in 3D too |
| Are goblins new enemies? | Yes: Goblin at level 3, Skeleton at level 8 | They replace the looks of the Restless Shade and the Shade Reaver, whose names and quests then no longer fit |
| Where do 3D hunts take place? | In the lava arena, and at Skull Gate in the Molten Forge | 3D fighters on the painted 2D maps; the light on them was made for lava |
| Is 3D on for everyone at once? | Yes: the user chose that on 2027-01-01, without a switch | A switch on the hunt window, off until the iPhone check |
