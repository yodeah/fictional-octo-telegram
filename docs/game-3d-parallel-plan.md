# Fights in 3D, with subagents

How several subagents build the rest of the 3D hunts at the same time. Written 2027-01-02 against `005fd45`. The prompt that runs it is [game-3d-parallel-prompt.md](game-3d-parallel-prompt.md).

What the 3D move is and why stays in [game-3d-plan.md](game-3d-plan.md), what is done in its [progress log](game-3d-progress.md). This plan replaces only the order of the work that is left
in stages 2 and 4. `AGENTS.md` still forbids parallel agents that edit code. The prompt lifts that for its own run.

## Where we are

Every hunt is in 3D, except with a sling. What a shade wears does not show: every armor is the same leather, every helmet the same bowl. Spears, tridents and glaives are swung like a greatsword,
the katar like a sword. All three zones are the lava arena. (So it was before round 1; what is merged since is in the progress log.)

## How it works

- **One lead,** the main session. It alone merges, writes the log and the docs, pushes and deploys, one package at a time.
- **Up to three workers,** each with one package, in a worktree and on a branch of its own.
- **Five lanes.** Two packages of the same lane never run together.
- **Four rounds,** with a stop after each, so that you can play before it goes on.

| Lane | Makes | Its own files |
| --- | --- | --- |
| MOVES | Weapons with moves of their own | A new `WEAPON.cjs` and `WEAPON.py` in `tools/gladiator/`, the new rig and the creator's three bodies on it |
| CLOTHES | Armor | New garment scripts in `tools/gladiator/`, new garment files in `idle/public/models/`; `live-creator.js` in package 2 |
| HEADS | Helmets, hats and masks | The same, for the head |
| ARENA | The places | `tools/gladiator/arena*.py`, `skull*.py`, `idle/public/sprites/arena/`, `showcase-arena.js`, `showcase-ground.js`, `showcase-fire.js`, `showcase-life.js` |
| PAGE | Loading, and who the enemies are | `hunt-3d.js`, `live-model.js`, `live-cast.js`, `huntStage.ts`, `HuntFight3D.tsx`, `foes` in `figures.ts` |

## The packages

**Bold** is what you notice in the game. "After" is what has to be merged first.

### Round 1 · No hunt left in 2D

| # | Lane | After | Package |
| --- | --- | --- | --- |
| 1 | MOVES | | **Slings hunt in 3D.** Whirl, loose and lob, and with somebody next to him only close moves, as the archer does |
| 2 | CLOTHES | | **Plate looks like plate,** in all eight metals. It is the first garment in a file of its own, see [below](#clothes-in-files-of-their-own) |
| 3 | ARENA | | **Hunts in the Molten Forge take place at Skull Gate,** which exists already. Each zone names its arena, and only the one that is needed is downloaded |

### Round 2 · What you wear shows

| # | Lane | After | Package |
| --- | --- | --- | --- |
| 4 | MOVES | 1 | **Spears thrust.** One set of moves for spear, trident and tide lance, with a throw |
| 5 | CLOTHES | 2 | **Lorica segmentata, cuirass and linothorax** |
| 6 | HEADS | 2 | **Helmets of gladiators, raiders and knights:** galea, murmillo, thraex, secutor, horned, spectacle, jarl, winged, great helm, bascinet, kettle hat |
| 7 | ARENA | 3 | **The Drowned Temple,** where everybody starts: flooded halls instead of lava |
| 8 | PAGE | | **Hunts start sooner.** Of a rig whose owner nobody sees, only the motion is downloaded, .6 to 1 MB less each |

### Round 3 · Three places, three kinds of fighter

| # | Lane | After | Package |
| --- | --- | --- | --- |
| 9 | MOVES | 4 | **The glaive sweeps** with moves of its own |
| 10 | CLOTHES | 5 | **Robes:** robes, mantle, vestments, rime robe, habit, shroud |
| 11 | HEADS | 6 | **Hats of shooters and casters:** cap, outlaw, straw hat, cowl, wizard, witch, crescent, skull mask. Every named unique gets the nearest shape there is, in its own colors |
| 12 | ARENA | 7 | **The Elysian Garden:** pale terraces under the moon |

### Round 4 · The rest

| # | Lane | After | Package |
| --- | --- | --- | --- |
| 13 | MOVES | 9 | **The katar punches and rips** with moves of its own |
| 14 | CLOTHES | 10 | **Scales and mail:** river scale, sunscale, tideguard, grave-mail, ossuary lamellar |
| 15 | CLOTHES | 14 | **Hides and cloth:** wolf pelt, boar hide, ashen cloak, gambeson |
| 16 | PAGE | 4, 5, 8, 9, 10 | **Enemies carry and wear what their entry in the game says,** such as the Mire Lurker's trident, where that has a model by then |

### When a package is done

Besides what `AGENTS.md` asks of every change:

- **MOVES:** at least six attacks that can be told apart by their outline, guard, hurt and both deaths. All three bodies, no crossed knees (`live-limbs.test.ts`), and every blow meets the body it hits.
  Real hunts with kills of 3, 4 and 12 s end on time.
- **CLOTHES and HEADS:** on all rigs and all three bodies, in idle, run, windup, hit and both deaths, the skin does not come through and nothing floats. At the normal camera it can be told from
  every other garment, and bronze from Lantern-gold.
- **ARENA:** fighters stand out from the ground and nothing hides them. A small version for phones, no larger than that of the lava arena (1 MB).
- **PAGE:** the same seed gives the same bout. Offline and back to 2D work as before.
- **All:** bouts of the named fighters are the same as before, event by event.

## Clothes in files of their own

Today all clothes are part of each of the creator's packs, and there are 30 of those on weapon rigs: ten rigs, three bodies. One more armor would mean baking all 30 again, about 1 MB each, and two
workers could never do that at the same time, as Git cannot merge them.

So package 2 adds a second kind of file: **one garment for one body,** three files an armor. As the fighter loads, the page takes the garment out of the pose it was made in and into that of his
weapon's rig, bone by bone, and joins it on as `compose` in `live-forge.js` joins weapons. The 30 packs stay as they are, and their leather remains for whatever has no garment yet.

Measured on 2027-01-02 with the clothes there are: taken off the sword's rig, put on each of the nine others, and compared with what was baked there. Sizes are in units; a fighter is about 3 tall.

| | Half of the points within | 95% within | Farthest | Between two points of the mesh |
| --- | --- | --- | --- | --- |
| Vest | .010 | .024 | .052 | .018 |
| Bracers | .010 | .022 | .046 | .018 |
| Helmet | .003 | .010 | .029 | .011 |
| Sandals | .014 | .048 | .085 | .021 |

- So a new weapon needs no new clothes, and new clothes need no other lane.
- A garment as large as today's vest (2,600 points) is roughly 100 KB a file before compression.
- **Not tested:** whether skin shows at the shoulders in motion, and anything that hangs, such as robes. Package 2 looks at the first with plate. Package 10 begins with one robe.
- If plate cannot be fitted this way, package 2 stops and says why. Then packages 5, 6, 10, 11, 14 and 15 wait for a new decision, and the others go on.

## What everybody touches

A new weapon adds a line or an entry in about a dozen shared lists: `figures.ts`, `showcase-attacks.js`, `showcase-moves.js`, `showcase-lineup.js`, `showcase-shield.js`, `clips.cjs`, `weights.cjs`,
`figure.py`, `live_kit.py`, `live.py` (`BUDGET`), `creator.py` (`SETS`), `showcase.html` and `hunt-3d.html` with `showcase-harness.ts`. A worker adds only its own entries there.

Code that shapes everybody stays as it is: `person.py`, `armor.py`, `body.py`, `sdf.py`, `reactions.cjs` and the logic of `live.py`. A change there would alter models that are not baked again.

The log, this plan, `mechanics.md`, `architecture.md` and the Encyclopedia are written by the lead, from the workers' reports. Every 3D change so far has touched most of them.

## What it gains

Counted with the lanes and dependencies above, as if every package took equally long:

| Workers | Steps for 16 packages |
| --- | --- |
| 1 | 16 |
| 2 | 9 |
| **3** | **7** |
| 4 | 6 |

Merging, looking and your stops come on top, so expect about twice as fast, not 2.3 times. It costs more tokens than one after another, as every worker reads the rules and the code afresh.

Three, because a fourth saves one step, and this Mac (10 cores, 16 GB) would run Blender, tests and previews for all of them. Blender takes turns, and so do the tests.

## Risks

| Risk | Answer |
| --- | --- |
| Two good changes look bad together | The lead looks at the merged game before each push, and you after each round |
| Stiff or weak blows, as nobody sees all of them | Key poses first, as paused frames; the lead sends them back before the bake |
| More models, slower phones | Each fighter stays within today's triangles; PAGE cuts downloads |
| No frame rate from a real iPhone yet | It is the first thing the lead asks you at the first stop |
| A worker goes wrong | After two returns its package is `failed`, its branch stays, and the others go on |

## Not in this run

- **Yours to decide.** How a new shade wakes: with the rusty sword ([285](../issues/285-wake-with-a-rusty-sword.md)) or bare-handed, which is in 3D now too. Goblins and skeletons as enemies of
  their own ([284](../issues/284-goblins-in-the-temple.md)). How ten attributes come out of five stats ([277](../issues/277-attributes-in-the-rpg.md)).
- **[Stage 3](game-3d-plan.md#stage-3--fights-that-count),** the Pit, the Gloam, raids and quests in 3D. It needs 277 first, and your word, as other fights stay in 2D until you say so.
- **[Stage 5](game-3d-plan.md#stage-5--catacombs-and-goodbye-to-2d),** the Catacombs and the end of 2D. It gets a plan of its own.
