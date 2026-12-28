# Arena look plan

> **Superseded on December 28, 2026.** The 2D fighting arena is being phased out and fights are real-time 3D only
> ([AGENTS.md](../AGENTS.md#arena-art-direction)). Don't start anything from this plan; it stays as a record.

How the fight and its arenas get as good-looking as possible. Written December 25, 2026 against `883a585`.
A plan, not shipped behavior: when a task ships, update [mechanics.md](mechanics.md) or [architecture.md](architecture.md)
if they are affected, and delete its row from [../fighting-ideas.md](../fighting-ideas.md).

## Decision

**We keep the current art and make it excellent.** Fighters, creatures and arenas stay painted by code in
`sprites.js`, `monsters.js` and `render.js`. The user chose this on December 25, 2026 after seeing the alternatives.

| Not chosen | Why |
| --- | --- |
| Blender models | Tried twice. The user disliked the result, and the scripted model was simple shapes in six poses per facing. The later sculpted gladiators are an exception, see below. |
| Painted sprite sheets | Best single poses, but 25 weapons × 7 shields × 20 armors cannot each have a sheet. Tried as the Red Duelist and removed. |
| Painted parts on the rig | Every part needs about five angles and an image generator or artist. |
| Bought or AI-made 3D models, Spine | New tools and licenses for something the rig already does. |

**Exception, December 27, 2026.** The user likes the gladiators sculpted and animated in `tools/gladiator/` (gladius, maul, flail and
heavy crossbow) and wants them kept and improved. They live in the [showcase](../idle/public/showcase.html), apart from the game. The same goes for the lava arena
they fight in there, made by `arena.py` ([plan](showcase-plan.md)). **Decision, December 28, 2026:**
the showcase's direction is real-time 3D, and its baked 2.5D pictures get no more work. The game's own
fighters stay painted by code, so the rest of this plan holds; how the sculpted ones are made is in [architecture.md](architecture.md).

Don't reopen the rest in an issue. [024](../issues/024-artist-drawn-sprite-sheets.md) stays on hold unless the user asks for it.

What code-painted art does better than the rest: every weapon, armor and metal works with every move, it is sharp at any size,
and **one change to a shared brush improves every fighter, creature and prop at once**. The plan leans on that.

## What is wrong today

Seen in the three arenas at 1280 × 900 and 375 × 812, and on a sheet of eight loadouts in four poses.

**Fighters**

1. Every part is filled with one flat color, so big shapes look like paper cut-outs (`fused`, `taper`, `disc`, `poly`).
2. Everyone but the unused New Varro stands upright with the knees together, so guard, windup and blow share one silhouette.
3. Armor stops above the hips. In a lunge, plate, scale, robes and pelt all show a bare midriff (new finding).
4. At contact a slashing blade is often hidden behind the head or shield, so the key frame of the blow shows no weapon (new finding).
5. A plain oval under the feet is the only shadow, so fighters float.
6. Every death is the same fall.

**Arenas**

1. **One arena in three colors.** Temple, forge and garden share the oval, the gold key rim, the diagonal slabs, the statues, the urns and the
   same dropped shield, arrows and sword (`platformRim`, `paving`, `surroundings`, `debris`).
2. The crowd is one ghost stamped 18 times (`shadeSpots`), floating in the water. Nobody seems to be watching a fight.
3. Scenery has the same thick black outline and contrast as the fighters, and the bright gold rim is the strongest thing on screen.
4. The light is flat: the middle of the ring is no brighter than the edge, and the far shore is as crisp as the floor.
5. The slabs are one size and one tone from edge to edge.
6. In the garden and forge, the front hill ends in a straight horizontal cut across the water (a bug: `ridge()` closes its shape at
   `base + 1`, which is y = −4.5).

## What good 2.5D games do

| Principle | Used here as | Source |
| --- | --- | --- |
| Make the middle of the arena the brightest area, and keep small props at the borders | Stage light, quiet edges | [For Sparta arena art](https://gamedeveloper.com/design/game-design-in-for-sparta-improving-the-arena-art-while-not-distracting-the-player) |
| Large angular floor shapes and strong edges organize the fight; ornament stays inside them; the brightest accents are kept for what matters | One big ground per arena, softer rim | [Hades art style guide](https://artstyle.games/guides/hades-art-style) (commentary, not from the studio) |
| Big shapes first, then medium and small; leave some areas empty on purpose; vary tile shape and turn | Ground materials before detail | [Trine level art notes](https://wiki.frozenbyte.com/index.php/Level_Art:_Composition) |
| Separate layers with haze that grows with distance; darken the scene before adding rim light or bloom | Haze behind the ring | [2D action lighting](https://gamineai.com/blog/lighting-2d-action-game-silhouettes-rim-ambient-shader-basics-2026) |
| Pose first: get the blow to read in as few key poses as possible, then add in-betweens; effects carry the force | Strike poses | [Dead Cells pipeline (Russian translation)](https://habr.com/post/416589) |
| Jump straight into a big windup, freeze on contact, and hold a follow-through that differs from the guard | Strike poses | [Notes on Sakurai's attack breakdown](https://github.com/flossbud/sakurai-game-design/blob/main/episodes/notes/036-breaking-down-attack-animations.md) |
| Heavier weapons hold the windup and follow-through longer (sword 100/100 ms, spear 200/150, hammer 250/300); smear only on the strike | Timing by weight | [Top-down attack animation](https://www.slynyrd.com/blog/2025/5/23/pixelblog-56-top-down-character-attack-animation) |
| Light blows freeze 2–4 frames, heavy 6–10 | Hit-stop | [Combat FX guide](https://gamineai.com/blog/pixel-art-combat-fx-hitstop-smear-frames-impact-timing-2026) (a starting point, no source given) |
| A death must show its cause, and the killing blow must be recognizable at once | Finishes | [Death animations](https://www.pcgamer.com/the-dark-art-of-creating-gorgeous-death-animations/) (introduction only) |

Hades itself rendered its characters from 3D models into frames and [painted most scenery by hand in 2D](https://steamcommunity.com/app/1145360/discussions/0/1738883810796606862).
We borrow the look (ink, big shadow shapes, a lit stage), not the pipeline. Talks on Guilty Gear Xrd and the English Dead Cells article could not be opened,
so nothing here rests on them.

## What was tried

Two passes in a scratch copy, not in the game. The code is in [prototype.diff](arena-look/prototype.diff), for reference: **don't apply it as it is.**

![Today and prototype in the three arenas](arena-look/arenas.jpg)

![Today and prototype on eight loadouts](arena-look/fighters.jpg)

| Tried | Verdict |
| --- | --- |
| Lit, body and shaded tones in the brushes | **Keep.** Improves all fighters at once. Muscle built from overlapping strokes shows seams: shade a fused part as one shape. |
| Wide stance for all melee fighters | **Keep.** The biggest gain per line of code. Exposes the armor gap and the bare hips more. |
| The fighter's own silhouette as a cast shadow | **Keep.** Grounds them. A quarter-size copy is enough. |
| Crowd as rows of stamped strips | **Failed.** Showed stepped blocks with flat feet. |
| Crowd on curved stone tiers, each hiding the feet of the row above | **Keep.** Makes the place an arena, and is best of all on a phone. |
| Haze behind the ring, light in the middle, dark edges | **Keep.** |
| Colored, softer scenery ink | **Keep.** Obstacles still use black ink and need it too. |
| A second ground per arena: water, cinders, turf | **Keep, refine.** Turf reads best. Water needs reflections and must not look like a hazard. Cinders are too faint. |
| Lighting the present art and nothing else | **Rejected.** Hardly visible (tested before this plan). |

Draw calls took 0.26 ms a frame before and 0.56 ms after at phone size, on this Mac. That is not a phone measurement. The stands were twelve
large layers; the real version should paint the stone into the floor and keep two moving crowd layers.

## Principles for every task

1. **Fighters win.** Squint at a screenshot: the two fighters must be the first thing you see. Scenery has lower contrast, softer ink and less saturation.
2. **Pose before frames, shape before detail.** A flat black silhouette must show the weapon, the facing and the phase of the blow.
3. **Improve the brush before the drawing.** Prefer a change every model inherits.
4. **Show, don't change.** `sim.js` and bout results stay as they are unless the issue says otherwise. The sim identity tests prove it.
5. **Nothing new to dodge.** Decoration may never look like a floor warning, a pit or a pool.
6. **Paint once.** Static scenery goes into the cached floor layer. No `ctx.filter` (Safari on iPhone ignores it) and no reading back canvases.
7. **Animation as in [AGENTS.md](../AGENTS.md), "Fight animation":** weight, clear poses, real contact.
8. **Gore as in [AGENTS.md](../AGENTS.md):** brief, stylized, no close-ups, severing only for rare executions.
9. **Compare every time:** the same seed and moment before and after, at 375 × 812 and 1280 × 800, plus the contact sheet (074).

## Fighters: proposals

**Bodies.** Round shading with a recipe per material ([179](../issues/179-round-bodies.md)), armor that closes at the waist
([181](../issues/181-armor-closes-at-the-waist.md)), dressed backs ([153](../issues/153-dressed-backs.md)), a helmet that reads from
every side ([154](../issues/154-crested-helmet.md)), and cast shadows ([184](../issues/184-cast-shadows.md)).

**Movement.** The wide stance ([152](../issues/152-wide-stance.md)), strike poses you can read in one frame
([182](../issues/182-strike-poses.md)), plumes and cloth that trail and settle ([183](../issues/183-trailing-cloth.md)),
reactions by weapon ([080](../issues/080-hit-reactions-by-weapon.md)), impacts in the live hunt
([159](../issues/159-live-hunt-impacts.md)) and planted turns ([085](../issues/085-planted-foot-pivots.md)).

**Finishes.** Three layers, so most deaths stay quick and a few are remembered:

1. *Every* final blow is staged: a held contact, the arena dims, the crowd rises ([185](../issues/185-staged-killing-blow.md)).
2. *Every* death falls by its weapon: cut, point, blunt, magic or shot ([017](../issues/017-better-fallen-poses-and-rare-finishers.md)).
3. *Now and then* a named finisher plays ([186](../issues/186-weapon-finishers.md)), or the arena takes the body ([187](../issues/187-arena-finishers.md)).

| Finisher | Weapon or place | What you see |
| --- | --- | --- |
| The Sand Nail | Spear, trident, lance | The body folds and slides back; the shaft stays standing in it |
| Split the Board | Axe, maul | The blow breaks the raised shield in two and carries on into the bearer |
| Bare-Headed | Mace, hammer | The helmet flies off, bounces twice and rolls to the rim |
| The Last Bow | Sword, gladius, rapier | One clean cut, a still second, then down to the knees and forward |
| Crest and All | Falx, greatsword | Very rare severing of the crest or shield arm, one arc of blood |
| Pinned Shadow | Bows, crossbows | The last arrow turns the body half round before it drops |
| Ash to Ash | Magic | The body chars from the wound out and falls as cinders |
| The Quenching | Forge pit | The body falls into the light; one flare, then smoke |
| Still Water | Temple | Falls into shallow water; ripples carry the blood outward |
| Laid to Rest | Garden | Petals settle on the body as the grass bends |

## Poses and looks: review

Every melee and shooting weapon in eight moments, ten body moves, all 20 armors from eight sides and 17 hunt enemies were laid out on sheets on 2026-12-25 and looked at one by one. Two repairs and new poses were
tried on a private copy ([poses.diff](arena-look/poses.diff)); a full bout ran on it without errors.

![Cuts and unarmored body, today and tried, and enemies today](arena-look/poses.jpg)

| # | What looks wrong | Cause | Tried? | Issue |
| --- | --- | --- | --- | --- |
| 1 | Without armor the arms float, and all champion arms have black holes | Torso without shoulders; two outlines cancel each other | Fixed in the copy | [198](../issues/198-whole-arms-and-bare-body.md) |
| 2 | Upright stance, knees together | Wide stance used for one build only | Works | [152](../issues/152-wide-stance.md) |
| 3 | Cuts scoop upward | Flat sweep at one height | Better; worst angles need work | [199](../issues/199-cuts-come-down.md) |
| 4 | Guard points at the floor, hand by the ear | Rest pose numbers | Better; blades can turn edge-on | [200](../issues/200-guard-pose.md) |
| 5 | Enemies in 17 of 20 armors are bare-chested | Shared body draws plate and robes only | No | [201](../issues/201-enemies-wear-their-armor.md) |
| 6 | Thrusts freeze during the hit | Contact starts at 94% of the move | Slightly better | [182](../issues/182-strike-poses.md) |
| 7 | One spike for two horns, eyes in front of the face | Heads drawn for the front | No | [203](../issues/203-enemy-heads-in-profile.md) |
| 8 | Robes are aprons or boxes | Flat panels | No | [178](../issues/178-robes-all-round.md) |
| 9 | Armor shows its front on the back | One drawing for both sides | No | [153](../issues/153-dressed-backs.md) |
| 10 | Bare belly in lunges | Armor ends at the ribs | No | [181](../issues/181-armor-closes-at-the-waist.md) |
| 11 | Crossbows do not kick, the bolt never leaves | Only the heavy crossbow has it | No | [202](../issues/202-shots-kick.md) |
| 12 | Run, dash, stagger and hurt look alike | Arms stay in guard | Run arm only | [204](../issues/204-tell-moves-apart.md) |

All enemies also share one bright blue. That is part of their own looks in [083](../issues/083-distinct-looks-for-the-shared-body-enemies.md), which now follows this group.

## Arenas: plan

**Step 1 · The stage, for all three.** Remove the horizontal cut ([190](../issues/190-backdrop-cut.md)), seat a crowd in curved stands
([188](../issues/188-crowd-in-the-stands.md)), light the ring as a stage ([189](../issues/189-stage-light.md)) and give each floor its own
ground ([191](../issues/191-floor-grounds.md)). This is most of what the right-hand pictures show.

**Step 2 · Three places instead of one.** Each arena gets its own edge ([192](../issues/192-arena-edges.md)) and then its own set:

| | Drowned temple ([193](../issues/193-drowned-temple.md)) | Molten forge ([194](../issues/194-molten-forge.md)) | Elysian garden ([195](../issues/195-elysian-garden.md)) |
| --- | --- | --- | --- |
| Story | A sanctuary the river has almost taken | The workshop that arms the damned | A paradise the dead can visit, never keep |
| Edge | Broken marble, water spilling over two gaps | Riveted iron plates and a slag gutter | A low clipped hedge with roses and marble posts |
| Ground | Sunken flags under shallow water | Iron grates over glow, cinder drifts | Turf and clover over a worn processional path |
| Landmark | A colossal drowned statue, leaning, one hand above water | A giant hammer that falls slowly behind the stands | An old olive tree with gold leaves |
| Obstacles | Fallen column drums and a sarcophagus in place of four identical cubes | Anvil block and quench trough | Marble bench, broken fountain |
| Light | Cold shafts through the broken roof | Low orange from the pit and grates | Late sun, long soft shadows |
| Moves | Slow ripples, drips, drifting candles | Sparks with each hammer fall, heat shimmer | Grass in the wind, petals, one passing cloud shadow |

**Step 3 · Alive.** Dark near shapes frame the phone picture ([196](../issues/196-near-frame.md)), and the arena answers the fight: ripples under feet,
cinders thrown up by a slam, bent grass, a crowd that leans in ([197](../issues/197-arena-reacts.md)).

Obstacle art may change; its collision shape and position may not. Catacomb rooms borrow these three looks but are underground: no stands or crowd there.

## Order

The queue follows `priority`. Fight work goes first by the user's decision; the numbers are set by hand (see AGENTS.md, "Issues").

| Wave | Priority | Issues | You should notice |
| --- | --- | --- | --- |
| 0 · Poses and looks | 101–112 | 198, 152, 199, 200, 201, 182, 203, 178, 153, 181, 202, 204 | Whole bodies, readable blows, dressed enemies |
| 1 · Foundation | 89–99 | 074, 190, 154, 179, 188, 189, 083, 184, 191 | Solid fighters in a real arena |
| Check | 88 | 009 | Smooth on a real phone before more is added |
| 2 · Weight | 78–87 | 163, 260, 080, 229, 262, 226, 085, 261, 183, 185, 162, 017, 160 | Contact, reaction, footwork and recovery read at a glance |
| 3 · Character | 69–77 | 186, 078, 192, 193, 194, 195, 079, 082, 155 | Finishers, and three different places |
| 4 · Life | 61–68 | 161, 187, 196, 197, 023 | Better framing, an arena that reacts |
| Rest | 50 + score | Every other fight issue | |

**Fight animation review, December 27.** Work through 163, 260, 080, 229, 262, 226, 085, 261 and 183 in that order.
229 and 262 make the pause on a hit livelier, and 162 moved up from wave 4 because fighters who cover each other hide all of it.
Use one worker per issue. Compare identical moments at 1280 × 800 and 375 × 812 before moving on.
The pivot check comes before recovery. If sharp turns are too rare, record the measurement and proceed.

**After each wave, stop and look.** Play a hunt and three bouts on a phone, compare with the pictures here, and let the user steer before the next wave.
Refine what a wave showed before starting new work: the first prototype of the crowd was wrong, and the second was right.

## Risks

- **Cache size.** More poses mean more frames: a baked frame is about 0.42 MB on a phone and the cache keeps 1,400. Do 009 before wave 2 adds poses.
- **Bake time.** Gradients in every brush cost time at the first bake. Keep the average under +40%.
- **Portraits and previews** share the brushes (`FighterPortrait`, `ChampionPreview`, `HuntScene`). Check them after 152, 179 and 181.
- **Clutter.** If a new detail is noticed before the fighters are, it goes.
- **Two teams in color-blind view.** Rim colors must still tell them apart after 079 and 179.
