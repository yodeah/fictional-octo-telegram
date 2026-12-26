# Ash & Obol playtest and art improvements

## December 25, 2026: missing and shared images

A source review at `c16afbf` of the player screens in `idle/`. The 339 JPEGs and 51 PNGs all returned image dimensions. The checked UI imports, Chronicle lookups, icon paths and 48 frame references resolved. The item check covered 1,419 distinct keys, including all 130 named uniques, all eight tiers of each gear type, shop stock, enemy drops, quest goods and supplies. Each resolved to a picture, including shared paintings. This was a file and code check. The checks below cover how the art looks in play.

**Already queued.** The matchup portraits and story bosses are covered by [129](issues/129-matchup-appearance.md), [130](issues/130-story-boss-portraits.md) and [131](issues/131-boss-silhouettes.md). Six errands borrow another scene in the Journal and Encyclopedia. [132](issues/132-living-sky.md) covers the living sky and is on hold. [133](issues/133-unpaid-toll.md), [134](issues/134-last-roll-call.md), [135](issues/135-ferrymans-wages.md), [136](issues/136-garden-storm.md) and [137](issues/137-charons-ledger.md) cover the other five. The three dungeon entrances, twelve Catacomb emblems, Pit header and contenders, and first ten metal variants have prompts [138–141](#catacombs-pit-and-equipment-art) below.

**New work.** Start with the two story deliveries and the creature guide. The Gloam, Slayer and Workshop can reuse pictures the game already draws. The Pit and Gloam emblems wait for 139, and the next batch of metal paintings waits for 141.

### [207 · Show the two story deliveries at the forge and gate](issues/207-story-deliveries.md)

**Hunt and Encyclopedia.** In `ui/Story.tsx`, Metal that remembers shows a vein of grave-steel ore and Wedges for the hinges shows an obsidian seam. Both ask for ten pieces from the Pack. The Encyclopedia shares those pictures through `chapterArt`.

**Prompt.** Paint the Iron Widow holding a broken sword over a brazier as the grave-steel remembers its heat. Show the Gardener setting an obsidian wedge under the rusted bronze hinge in the moonlit Garden. Use `items/scrap.3.jpg` and `items/scrap.4.jpg` for the materials. Give both scenes Chronicle keys, update the two descriptions in `chapterArt` and cover the new keys in `tests/art.test.ts`.

**Check.** Compare both Hunt cards with their 66 px Encyclopedia thumbnails and the corresponding Pack items. Keep the sword and hinge clear above the captions at 375 and 1280 px. Mining still shows the ore seams.

### [208 · Show rivals and Sworn before a Gloam fight](issues/208-gloam-portraits.md)

**Gloam.** What rivals see has a portrait of your shade. Opening Gear shows the rival’s equipment and, in 2v2, their companion’s name. The Sworn list gives only names, levels and styles.

**Prompt.** Use `FighterPortrait` in `ui/Gloam.tsx` with `botFighter(v)` for the rival and the same `swornFor` call as the fight for their partner. Show the current Sworn and candidates using `swornFighter` at the displayed time. Paint expanded targets and visible candidates only. Keep the compact target summary and gear details readable.

**Check.** Open Gear in Alone and With your Sworn, recruit a different partner and compare the portraits with the first arena frame. Try Show all, a long name and a refresh while a target is open. At 375 and 1280 px, check that the Attack and Recruit buttons stay accessible.

### [209 · Show the six boon emblems in the Pit and Gloam](issues/209-duel-boons.md)

**Cinder Pit and Gloam.** The Pit cards and watched bouts use colored names for the six blessings. The Catacomb set in [139](issues/139-boon-art.md) includes all six.

**Prompt.** Share the emblems for `ember`, `storm`, `leech`, `ward`, `fury` and `swift` by boon ID. In `ui/Pit.tsx` show each beside the contender’s boon before a bet. In `ui/Watch.tsx` use the recorded lineup to show the same emblem once per side, including raids and replays. Keep the names and effect descriptions.

**Check.** Compare each emblem with the Catacomb choice. Watch a free bout, a wager, a raid replay and a 2v2. At 375 and 1280 px, check both sides, a shared boon and a story duel with no boons.

### [210 · Show the four Slayer enemies on the Gaoler’s list](issues/210-slayer-quarry.md)

**Slayer.** The active task shows its target, but the Slayer enemies list at the bottom of `ui/Slayer.tsx` has only names and ranks. Hunt already shows the quarry before a player accepts a task.

**Prompt.** Use the still `EnemyPortrait` from `ui/HuntScene.tsx` beside each enemy in the existing list. Keep the level, required rank and locked styling together. Use the same enemy data as the task card.

**Check.** Compare the Mire Lurker, Cinder Husk, Pale Banshee and Chained Gaoler with their Hunt portraits. Check locked and available entries at 375 and 1280 px and the active task after accepting it.

### [211 · Make stronger charms recognizable in the Pack](issues/211-charm-ranks.md)

**Pack, Sutler and Hunt drops.** The five stat paintings in `art/items/charm.*.jpg` serve every bonus. A +2 Attack charm and a +6 Attack charm look identical. The shop and enemy drops currently use 14 combinations across +2 to +6.

**Prompt.** Keep each stat’s silhouette. Add a small, legible rank mark to the picture in `ui/ItemView.tsx` for ordinary stat charms, using the parsed bonus. Check the keys from `sutlers` and `dropTable` and support older saves. Keep the Ferry Bell, hood and named relics free of rank marks.

**Check.** Compare the Garden shop’s +2 charms with the Pit Champions’ +6 Attack and Ranged drops. Inspect Pack tiles, the large item view and the smallest drop previews at 375 and 1280 px. Check the marks against the printed bonuses.

### [212 · Show the weapon and gems before committing a Workshop upgrade](issues/212-workshop-previews.md)

**Workshop.** Forge gear and Reinforce already show painted items. Set gems and Enchanting in `ui/Workshop.tsx` show the selected weapon as text in a menu. The three gem choices are text only, even though each has a painting.

**Prompt.** Use `ItemArt` for the selected weapon beside each picker and for Ruby, Sapphire and Onyx beside the Set buttons. Show filled and open sockets with the weapon so a player can check the permanent choice. Keep the existing costs, quantities and disabled reasons visible.

**Check.** Switch between two weapons, including an equipped one. Set a gem in a three-socket weapon and change its enchantment. Check that the selected picture, sockets and costs follow the item at 375 and 1280 px. Try an empty Pack and a full set of sockets.

### [213 · Put the six Catacomb creatures in the Encyclopedia](issues/213-creature-guide.md)

**Encyclopedia.** Catacomb creatures uses the same entrance painting as the other three Catacomb topics. The six creatures are described in a single paragraph. The door preview already draws each one.

**Prompt.** In `ui/Encyclopedia.tsx`, pair the descriptions with `CreaturePortrait` from `ui/catacombs/bits.tsx` and the names from `CREATURES`. Show the Ash Hound, Grave Wisp and Tomb Brute, then each dungeon’s boss. Keep the elite explanation with the ordinary creatures. Draw the portraits when the topic opens and keep the names and abilities searchable.

**Check.** Search for Grave Wisp, Hot Chain and Cold Gaze. Compare the portraits with door previews and boss introductions. At 375 and 1280 px, expand and collapse the topic and check the names, descriptions and full silhouettes.

### [214 · Finish Iron and Grave-steel art for the common forge patterns](issues/214-forge-metal-art.md)

**Workshop, Sutler and Pack.** After [141](issues/141-item-metal-art.md), seven of the ordinary forge patterns that take a metal finish still use a shared picture for Iron and Grave-steel.

**Prompt.** Paint `@2` and `@3` versions of rapier, longbow, heavycrossbow, reedwand, cinderstaff, kite and codex. Match the shape and framing of the existing pieces. Use the sword variants for the metal finish and keep the wood, binding and pages distinct. Check `patterns` in `rules/trades.ts` against `arenaPalette` and exact-key precedence in `ui/ItemView.tsx`.

**Check.** Compare all fourteen pictures in the forge and the full item view at 375 and 1280 px. Check the existing Obsidian rapier, longbow and heavy crossbow, and the fixed colors of Sun khopesh, Tide lance, Sunscale and Tideguard.

## December 25, 2026: the Catacombs, camera and creature models

A review of the Catacombs at `947787d`, which the December 24 arena review left out. The questions were why the camera moves oddly when
creatures appear, whether there are too many effects, and how the models can look better. Nothing in the game was changed. Paths are under
`idle/`. Impact runs from 1 to 5, and score is impact per 10k tokens.

- **Camera.** The bug is real, and it is a phone bug. 134 rooms from 18 runs (three champions, three dungeons, level 30) were played frame by
  frame at the arena’s real sizes, 351 × 552 on a phone and 976 × 544 on a desktop. On the phone, 92 of 111 waves and all 16 boss
  introductions made the picture jump. On the desktop none did. [168](issues/168-ease-pack-camera.md) has the cause and a tested remedy.
- **Effects.** There are not too many in general. In 3,281 phone frames from 27 rooms, effects changed more than 35% of the champion’s part of
  the picture in 2%. Four things stand out: Judgement (170), the arrival rings (171), swings and dash copies (172).
- **Models.** Looked at the six creatures and the three practice champions in 5 to 8 facings and up to 10 poses. Front views are strong. Side and
  back views are where they fall apart.
- **Played.** Practice rooms in the Flooded Stair with Varro at 375 × 812 and 1280 × 800. The one console error was a script fetch
  failing in the preview browser; the game ran on.
- **Tried.** Quick versions of 168 (steps 1 and 2, phone size only) and 179 (one recipe) ran in a scratch copy. They are not in the repository.
- **Not covered.** Real phones, real frame rates, landscape phones, 1v1 and 2v2 bouts, and a paid run.

**Order.** Start with 169, whose edge check the model tasks use, then 168. ~~Do 173, 175 and 177 before 179~~: changed the same day, 179 now goes
first, see [the arena look plan](docs/arena-look-plan.md). Issue [097](issues/097-catacombs-portrait-camera.md) (a closer camera on phones) now waits for 168. The wide stance, dressed
backs and the crested helmet are already queued as 152, 153 and 154 and are not repeated here. The new face (150) landed during this review.

### Camera

#### [168 · Ease the phone camera when creatures arrive](issues/168-ease-pack-camera.md)

**Catacomb rooms on a phone held upright.** When a new wave climbs out of the floor, the picture jumps back in a single frame, then creeps in again. In 92 of 111 waves the zoom fell by more than 10% between two frames: 37% in the middle case, 76% at worst. Every boss introduction ends in the same jump, 67%. In between, the zoom changes direction 26 times a minute, against 5.5 on a desktop.

Impact 5 of 5, about 5k tokens, score 10.0.

**Prompt.** The jump comes from the last lines of `aimCamera()` in `public/engine/render.js`. In portrait they set `camera.zoom = Math.min(camera.zoom, …)` with no easing, so that a retreating duelist never leaves the picture. A wave adds fighters up to a whole arena away, and the clamp answers in one frame. The boss introduction returns before the clamp, which then fires on the first frame of the fight. Keep the clamp for bouts without creatures and replace it in packs (`isPack(duel)`):

1. **Weights.** Give each creature a weight from 0 to 1 in a `Map` cleared by `reset()`. Creatures of the opening lineup start at 1. An arrival stays at 0 until `emerged()` reaches 1, then rises over 0.7 s. A dead creature falls to 0 over 0.9 s instead of dropping out at once. Frame the point between the champion and the creature at that weight, eased, so the framed area never jumps.
2. **Out fast, in slowly.** Ease the logarithm of the zoom. Going out, follow at rate 5, at most 1.6 a second. Going in, wait until the closer framing has been possible for 0.8 s, then move at most 0.35 a second. Ignore differences under 8%.
3. **The champion always stays in the picture.** If they come within 0.6 units of an edge, pan first and zoom out second, still eased.
4. **The end of the introduction** eases from the boss to the fight in about 0.6 s with the same rules.
5. Leave the doors at rest (`room`), the lean on the last kill (`finisher`), reduced motion and 1v1 bouts as they are.

A quick version with steps 1 and 2 cut the jump at a wave from 38% to 0% in the middle case and from 70% to 1% at worst (45 rooms, 56 waves), and the changes of direction from 28 to 15 a minute. The champion was then out of the picture 0.3% of the time and creatures 1%, which is why step 3 is needed.

Expose the camera read-only on `HadesRender` and add `idle/tools/pack-camera.html`: it plays rooms from `roomBattle()` at 1/60 s, in the order `useBout()` uses, and prints the figures below. Issue 097 builds on this one.

**Check.** Over at least 40 rooms with waves at 351 × 552 (the arena on a 375 px phone) and 976 × 544 (desktop): no zoom step above 3% in one frame before the last kill, at most 15 changes of direction a minute, the champion never outside the picture. Then watch a full run of each dungeon at 1× and 2×, including the three introductions.

### Effects

#### [170 · Keep fighters visible under Judgement](issues/170-judgement-light.md)

**The Pale Warden’s Judgement.** The pillars of light turn the middle of a phone screen white for half a second. In the worst frame measured they changed 90% of the champion’s part of the picture, the highest of any effect, just when the player wants to see who was hit.

Impact 3 of 5, about 3k tokens, score 10.0.

**Prompt.** In `drawCasts()` in `public/engine/render.js`, each `judge` spot draws three stacked rectangles, nine units tall, with `lighter`. Neighbouring pillars add up to white. Draw each pillar as light falling from above: strongest at the floor and fading out by about 3.5 units, with soft edges from one cached gradient sprite instead of hard rectangles. Draw it behind whoever stands in it (sort at `spot.y - .3`), then add one thin ring of light on the floor in front. Take the strongest pillar where two overlap instead of the sum. Hold the flash for 0.12 s, then fade over 0.3 s, and leave a short glow on the flagstones. The floor warning before the strike and the numbers stay as they are.

**Check.** Pause on the brightest frame of three seeded Pale Warden fights at 375 and 1280 px. The champion’s outline, weapon and life can be read, and each struck circle is still obvious. Effects change less than 45% of the champion’s part of the picture (now up to 90%).

#### [171 · Let creatures climb out of the floor](issues/171-creatures-climb-out.md)

**Every wave in the Catacombs.** An arriving creature is its idle picture stretched up from flat like rubber, under two thick white rings that are the brightest thing on screen. Three hounds at once are six rings, and the hounds themselves are easy to miss.

Impact 4 of 5, about 8k tokens, score 5.0.

**Prompt.** Two parts, both drawing only. `emerged()` still runs over the 0.5 s of `spawnUntil`, and nothing in `sim.js` changes.

1. **The body.** Add a `rise` animation with 5 frames for creatures in `public/engine/sprites.js` (`frames`, `get`, `warm`) and `monsters.js`, and use it in `drawFighter()` in `render.js` instead of `ctx.scale`. The Ash Hound claws up forelegs first, shakes and lands. The Tomb Brute pushes a slab aside with both fists and heaves its back up. The Grave Wisp comes up as a blue flame that gathers into the skull. Clip each at the floor line, so the part still below ground does not show.
2. **The mark.** In `footing()` and in the `spawn` event of `onEvent()`, replace the rings with a crack in the floor and a low glow in the creature’s own color (`look.rim`), under the body and never over the champion. Draw one short ring for an elite only. Use at most 12 bits of dirt a creature and 30 a wave, against 50 a creature now.

Keep `prefers-reduced-motion` calm: the crack and a fade, without the jump.

**Check.** Watch ten waves at half speed at 375 and 1280 px. You can name each creature before it stands, nothing hides the champion, and the first bite never comes before the body is up. Compare `HadesSprites.stats()` before and after, since `rise` adds frames.

#### [172 · Keep swings and afterimages off the bodies](issues/172-swings-behind-bodies.md)

**Melee fights in the Catacombs.** Most of the time there are not too many effects: in half of 3,281 sampled frames they changed 2% of the champion’s part of the picture. The trouble is in the busy moments. Where they changed more than a third, two did most of it: the pale arc of a swing and the copies left by a dash, each about 16% on its own. Blood, sparks, rings and numbers came to about 2% each.

Impact 3 of 5, about 5k tokens, score 6.0.

**Prompt.** `drawTrails()` in `public/engine/render.js` runs after all bodies, so every arc lies on top of its owner and of whoever is behind it.

1. Draw an arc in two halves as entries in `items`: the part farther from the camera than its owner at `owner.y - .02`, the nearer part at `owner.y + .02`. Where it crosses the owner’s body, cut it to 35% strength. Leave thrusts, bolts and streaks on top.
2. Draw dash copies (`ghosts`) just behind their owner, never over them. In a pack, keep at most three copies, and none within 0.6 units of where the fighter is now.
3. (Now [259](issues/259-effect-budget-in-a-crowd.md).) In a pack, give effects a budget: at most 160 particles (now up to 407), dropping sparks and dust before blood, and at most three words or numbers over one fighter (seven were stacked over the champion as a wave arrived). When a fourth comes, drop the oldest word, never a number, STAGGERED or a boss’s warning.
4. Leave 1v1 and 2v2 bouts as they are, apart from step 1.

**Check.** Take the same seeded frames before and after with Varro in all three dungeons. Fewer than 1% of frames have more than 35% of the champion covered (now 3.1% for Varro), and a heavy blow still feels heavy at full speed. Check the Fight Sim in 1v1 and 2v2, and the frame time at phone size.

### Creature and fighter models

#### [169 · Show the Bellows Keeper’s whole chimney](issues/169-bellows-chimney.md)

**The Bellows Keeper from the front.** From the front and one three-quarter side, the chimney on his back ends in a flat cut and its flame is missing. The picture is baked too small for it.

Impact 2 of 5, about 1k tokens, score 20.0.

**Prompt.** In `creature('bellows-keeper', …)` in `public/engine/monsters.js`, `points` decides how large the baked picture is, and the chimney’s mouth, flame and sparks are not in it. Push the chimney tip plus room for the flame and sparks, in the same place where it is drawn so that it follows every pose. Then look for the same mistake in the other five creatures: bake every facing, pose and boss spell at 100 pixels per unit and list any frame with ink touching the border. Add that check to `tools/sprites.html` as `?edges`, so later art changes can use it.

**Check.** `?edges` lists no frame for the six creatures, normal and elite. Look at the Bellows Keeper in `tools/sprites.html?monster=bellows-keeper&rows=idle,windup,active&facings=2,4,6,12`. The chimney is whole and the flame shows.

#### [173 · Redraw the Ash Hound](issues/173-redraw-ash-hound.md)

**The creature seen most in the Catacombs.** The hound is a smooth dark tube with bones stuck on. From the front the skull hangs over two stubby legs and there is no chest. From behind it looks like a small person standing up. Its running and resting pictures are nearly the same, and its dark hide sinks into dark, bloodied flagstones.

Impact 5 of 5, about 10k tokens, score 5.0.

**Prompt.** Redraw `hound()` in `public/engine/monsters.js`, keeping the options object, so that the three-headed Gate Hound gains from it too.

1. **Body.** Build it from a deep rib cage, a tucked waist, a haunch and a shoulder blade that moves with the leg. The neck should rise from the shoulders as a wedge instead of ending in a disc. Make the legs about 20% longer, with a clear elbow, hock and splayed paw.
2. **Front and back.** Facing the camera (`sin(facing) > .7`), show the chest between the forelegs, the skull above it and the haunches as smaller shapes behind. Facing away, show the rump, tail and hind legs, with ribs and shoulders shortened above, and the head low in front.
3. **Bones that belong.** Ribs should break through torn hide, with a dark gap and embers behind each, instead of lying on top. The spine should follow the back and get smaller toward the tail.
4. **Gallop.** Make the 10 run frames a real gallop: gathered with all four paws under the belly, then stretched with the back arched. The head stays level. At rest it paces, head low, hackles moving.
5. **Attack and death.** The bite starts from a crouch with the lips drawn back. Dead, it lies on its side with loose legs. Now the thighs become four round balls.
6. **Contrast.** Lighten the upper back and darken the belly, so the outline reads on all three floors without a brighter rim.

Return every joint that sticks out in `points`.

**Check.** Compare 16 facings and all poses at 40 and 100 pixels per unit, normal and elite, with `?edges` from issue 169. As a flat silhouette, front, side and back can each be told apart, and so can idle and run. Look at a five-hound room on the temple, forge and garden floors at 375 px, then fight the Gate Hound. Bake time stays under 1.5 times today’s.

#### [174 · Make the hounds of a pack differ](issues/174-pack-variety.md)

**Rooms with three to five hounds.** Every hound in a room is the same picture. A pack looks like copies, and it is hard to follow which one is hurt.

Impact 3 of 5, about 5k tokens, score 6.0.

**Prompt.** Add a `look` of 0, 1 or 2 to creatures, chosen in `specOf()` in `public/engine/render.js` from the fighter’s index, so a seed always gives the same pack. Pass it through `Sprites.get` and its cache key, which now drops everything but `monster`, `elite` and `frozen`. For the hound, change the outline as well as the color: 0 is today’s ash hide; 1 is lean and burnt, with a torn ear and more bare rib; 2 is heavy and scarred, with a broken collar and a snapped chain. Vary body size by at most 6% in the drawing only, since `size` also sets collisions. Give the Grave Wisp two looks (a cracked skull, a missing jaw) and the Tomb Brute two (other carvings, moss or a leaning cross). Start each creature’s breathing and stride at a different point. Extend `warm()` to the looks in the room.

**Check.** In 20 seeded hound rooms, neighbors never share both look and pose for more than a second. All looks read as the same creature at 40 pixels per unit. Record cached frames and memory after a five-hound room before and after. If memory grows by more than a third, do issue 009 first.

#### [175 · Make the Tomb Brute readable from the side](issues/175-tomb-brute-side.md)

**The heaviest creature, seen side-on.** From the front the brute is one of the best models. From the side it falls apart: one arm hides both legs and the far arm, the skull sits inside the shoulder, and it looks like a stack of slabs on one foot. In the slam its fists cover its feet.

Impact 4 of 5, about 7k tokens, score 5.7.

**Prompt.** In `creature('tomb-brute', …)` in `public/engine/monsters.js`:

1. Spread the side view. When `|cos(facing)|` is large, put the near fist forward and the far fist back, and stagger the feet front to back, so that two arms and two legs show. Add this to the `stance` table’s poses instead of a special case for each part.
2. Push the head forward and down out of the shoulders, so the skull and the lantern light in the ribs show in profile. Shrink the near shoulder slab by about 15% from the side.
3. Give near and far limbs different values: the far side one step darker and cooler. Now both are the same grey.
4. Slam: fists together at the top, hips back, then the whole back rolls over the blow. At contact the head stays visible above the fists.
5. Walk with weight: the body drops onto each fist, and the slabs on its back shift a frame later.
6. Break up the large grey faces with chisel marks, a chipped edge and a few letters worn away. Two or three marks a slab are enough at arena size.

**Check.** Compare 16 facings of idle, run, windup, active, recover and dead at 40 and 100 pixels per unit. In the side silhouette you can count two arms and a head. Watch three brutes in the Catacombs at 375 px. The blow still lands on the frame it does now.

#### [176 · Give the Grave Wisp a skull in profile](issues/176-grave-wisp-profile.md)

**Grave Wisps from the side and behind.** From the front the wisp is a clear, angry skull. From the side it is a smooth white ball with a glow at its edge, without jaw, cheek or eye socket. From behind, the blue flame looks like a bib.

Impact 3 of 5, about 4k tokens, score 7.5.

**Prompt.** In `creature('grave-wisp', …)` in `public/engine/monsters.js`, the skull is two fused capsules and the features only fit the front. Shape it by facing: a long cranium with a brow, a temple hollow, a cheekbone, a nose gap and a separate jaw that hinges at the back. In profile draw one full socket with its light, the nose gap at the edge and the row of teeth. Turn the forehead crack with the head, where it is now a flat mark. From behind show the seams of the skull, a broken hole with light inside, and the top of the spine joining below it. Let the flame lick up round the hole, not hang over it. Give the flame one tongue that trails longer when the wisp moves, so its speed can be seen. Keep the spit in the same place.

**Check.** Compare 16 facings at 40 and 100 pixels per unit in idle, run, windup, active, stun and dead. As a flat silhouette the side view shows which way it looks. Fight a room with two wisps in each dungeon.

#### [177 · Give the Pale Warden a robe instead of a ball](issues/177-pale-warden-robe.md)

**The last boss of the Catacombs.** Below the belt, the Pale Warden is a sphere. The robe ends in a round blue ball with small spikes at the sides and a glow in the middle, so the grandest boss looks like a chess pawn.

Impact 4 of 5, about 4k tokens, score 10.0.

**Prompt.** In `creature('pale-warden', …)` in `public/engine/monsters.js`, the robe is `fused([[base, waist, spread * 1.7, …]])`. The round end of that capsule, almost two units wide, is the ball, and the ragged hem is mostly lost inside it.

1. Build the skirt as a closed shape from waist to hem: straight folds that widen downward, ending in a ragged edge that follows a flat ellipse on the ground. Use `ring()` for the hem and order the panels by depth, so the far edge shows as a dark inside.
2. Let it float: the hem hangs a hand above the floor, with cold light and mist below it. Move the light from the front of the robe to the gap under it.
3. Give the folds two values and a gilt border along the hem that matches the mantle.
4. Trail the hem behind him when he moves, by about 0.25 units, and let it swing past when he stops, turns or strikes. In `dead`, the empty robe sinks into a flat pool of cloth around the hood.
5. From the side, separate the near sleeve from the body with a dark gap. They are now one blue shape.

**Check.** Compare 16 facings of idle, run, windup, active, the three spells and dead at 40 and 100 pixels per unit. No facing shows a round bottom. Play the introduction and a full fight at 375 and 1280 px.

#### [178 · Make robes go all the way round](issues/178-robes-all-round.md)

**Every mage: the shade, Livia, rivals and enemies in robes.** Champions’ robes are an apron. The panels hang only at the front, so from the side a mage walks in trousers with a short coat. The older body used by some enemies has the opposite fault: its skirt is a flat, six-sided box with a foot poking out.

Impact 4 of 5, about 6k tokens, score 6.7.

**Prompt.** In `public/engine/sprites.js`, `robes.hips` in `armorLooks` draws four strips at the front, and `skirt()`, used with `robe = true` by shroud, vestment, rimerobe and habit, sets seven panels 0.11 to 0.2 units forward. In `figure()`, the robe is one polygon around six hem points.

1. Write one helper, `gown({ P, vector, p, lean, hipZ }, colors, drop, hem)`, that hangs 12 panels round the hips. Skip panels turned away, except their dark inside at the hem, and draw the far ones before the legs and the near ones after.
2. Let the stride push it: the leading knee lifts the front panels, and the trailing leg pulls the back ones. A slit on one side shows the leg on a long step. The hem falls to mid-calf.
3. Use it for the five robe armors, and for `figure()` in place of the six-sided box. Keep each armor’s own colors, border and torso.
4. Add an `idle` sway and a swing after a dash or blink in the poses that exist. Do not add frames.
5. In `lying` poses the cloth falls flat along the legs.

Issue 153 dresses the back of melee fighters. Keep the two apart: robes cover its cloth panel.

**Check.** Compare all five robes in 16 facings at 46 and 105 pixels per unit in idle, run, windup, blink, hurt and dead, with and without a cape. No trousers show from the side at rest. Look at the creation preview, a mage’s hunt, Livia in the Catacombs and the Ember Priest. Sim identity tests do not change.

#### [179 · Shade bodies so they look round](issues/179-round-bodies.md)

**Every fighter and creature.** Each limb, torso and robe is filled with one flat color, and depth comes only from a shadow along the outer edge. Large parts look like paper cut-outs, most of all in the closer phone picture.

Impact 3 of 5, about 8k tokens, score 3.8.

**Prompt.** The brushes in `public/engine/sprites.js` do this: `fused()`, `taper()` and `disc()` fill with a single color, and `bake()` then shades the whole outline once.

1. Shade in the brushes, so every model gains without new drawing. For each segment, fill across its width: a lighter band toward the upper left (the light `bake()` already uses), the base color, a darker core on the far side and a slightly lighter last edge. Keep two or three clear steps, as in ink and gouache, not a smooth plastic gradient.
2. Give materials their own recipe, by an optional last argument: skin (soft, warm shadow), cloth (wide, matte), leather (small dull highlight), metal (narrow bright band and a dark line beside it), stone (none, since `block()` already lights its faces), bone (warm light, violet shadow).
3. Dark colors need larger steps. In a quick version with one recipe, cloth and arms looked rounder, but the dark hound barely changed.
4. Where one part lies over another, add a thin soft shadow on the lower one: arm on torso, helmet on neck, shield on arm.
5. Lower the overall edge shadow in `bake()` (now 0.55) to match, or everything gets darker.

Keep the light direction and shadow color in one table, so issue 079 can tint them by arena.

**Check.** Put sheets of Varro, Cassian, Livia, a level 6 shade in leather, one in plate and all six creatures side by side, before and after, at 40 and 100 pixels per unit. Forms look round at both sizes, and team colors and faces stay as clear. Average bake time grows by less than 40%.

#### [180 · Show the damage on creatures](issues/180-creatures-show-damage.md)

**Brutes and bosses in long fights.** A creature with a sliver of life looks as fresh as when it arrived. Boss fights last most of a minute, and only the bar shows that you are winning. Issue 082 does this for fighters and leaves creatures out.

Impact 3 of 5, about 8k tokens, score 3.8.

**Prompt.** Add `wounds` (0, 1, 2) for creatures to `specOf()` in `public/engine/render.js` and to the cache key: 1 below 60% life and 2 below 30%, the shares at which bosses change phase. Draw them in `monsters.js`, always in the same places so frames do not flicker:

- **Tomb Brute:** cracks spread from the lantern, then a shoulder slab is gone and green light shows in the break.
- **Gate Hound:** a gash with embers in the flank, then one head hangs with a dark eye. Its chains are already gone below 30%.
- **Bellows Keeper:** the belly grate bends and leaks fire, then half the mask is broken off and the glow turns white.
- **Pale Warden:** the robe is torn and light leaks out, then the hood is split and the lantern glass is cracked.
- **Ash Hound and Grave Wisp:** they die too fast for two steps. Draw step 2 only.

Throw a few chips or sparks when a step is crossed, inside the effect budget of issue 172. Keep it stylized: stone, iron, cloth and bone may break, but no lingering gore. Bake the next step’s idle and run frames over several frames before it is needed, as `warm()` does.

**Check.** Fight each boss at 375 and 1280 px and pause at 100%, 50% and 20% life. The three states can be told apart without the bar. There is no visible hitch when a step is crossed. Record cached frames before and after.

## December 24, 2026: arena fights and fighter models

A review of the arena at `71dfecb`, with fighter models as the main concern. All 15 proposals were approved on December 24. Paths are under
`idle/`. Impact runs from 1 to 5, and score is impact per 10k tokens.

- **Simulated.** More than 10,000 seeded bouts at levels 3 to 95 with nine weapons, against shades and hunt enemies. In the main run of 1,944,
  none reached the 150-second limit. In 1,500 mirror bouts, neither side of the arena had a clear advantage.
- **Watched.** A seeded Fight Sim bout in Chromium, Firefox and WebKit at 375 × 812, and in Chromium at 1280 × 800. It ended at 28.683 s every
  time with no console errors. Live hunts, full screen and Watch a kill in WebKit: levels 6, 45 and 85 at 375 × 812, and level 85 at 1280 × 800.
- **Prototyped.** Quick versions of 150, 151, 153, 156 and 157 worked in a scratch copy. They are not in the repository.
- **Not covered.** Real phones, real frame rates, 2v2 and the Catacombs.

Issues [078](issues/078-victory-pose.md), [079](issues/079-fighters-lit-by-the-arena.md), [082](issues/082-fighters-show-damage.md),
[083](issues/083-distinct-looks-for-the-shared-body-enemies.md) and [008](issues/008-synthesized-combat-sound-with-a-mute-button.md) came up again
and are not repeated here. 083 now waits for 154, so the new enemy heads build on the redrawn helmet.

### Fighter models

#### [150 · Give the player a face](issues/150-player-face.md)

**Every bout, hunt and preview with an unhelmeted shade.** Without a helmet, the shade has no eyes, and from the side the brows and fringe stick out in front of the head as loose shards. This is the character the player made, on screen in every hunt.

Impact 5 of 5, about 6k tokens, score 8.3.

**Prompt.** In `championFigure` in `public/engine/sprites.js`, the appearance branch of the head places features up to .23 units out, and `vector()` multiplies that by `SIZE` (1.38), while the head disc is only .205. Place features on the skull’s surface instead: a helper that turns an angle around the head and a height into a point at radius .205 / SIZE. Skip each feature when its surface faces away from the camera. Draw hair as a cap with a hairline, then brows, eyes with a dark pupil, nose, mouth and ears. Give Cropped, Braided and Shaved clearly different outlines, and let gender change jaw and brow only slightly. Keep every hat in `hat()` fitting, and the fallen and staggered poses working.

**Check.** Compare all 16 facings, three hair styles, five skin tones and every hat at 46 and 105 pixels per unit. No feature may leave the head outline. Look at the creation preview, a hunt and a watched kill at 375 and 1280 px.

#### [151 · Give shields thickness from the side](issues/151-shield-thickness.md)

**Fighters seen from the side.** Side-on, a round shield or buckler collapses into three loose vertical sticks. Two fighters facing each other left and right is the most common view there is.

Impact 4 of 5, about 4k tokens, score 10.0.

**Prompt.** In `shield()` in `public/engine/sprites.js`, the rim, face and boss are flat rings at slightly different depths, so edge-on each becomes a line. Give the shield a body: fill the outline around a back ring and a front ring for the rim, and a second one for the domed face, then set the boss on top. Hide the plank lines when the face is nearly edge-on. Do the same for the kite shield in `offhand()`. The scutum and tower are already curved, so leave them. Keep cracks, the rear view with the hand on the grip, and the fallen pose.

**Check.** Compare buckler, round and kite shields in all 16 facings, at rest, running, bashing, blocking, cracked and fallen. No facing may show separate lines. Compare average bake time before and after.

#### [152 · Use the wide fighting stance everywhere](issues/152-wide-stance.md)

**Every melee fighter.** The current stance is upright with the knees together. A better one already exists: weight low, feet apart, shoulders turned into the blow. Only the Fight Sim’s New Varro uses it, never the RPG.

Impact 5 of 5, about 8k tokens, score 6.3.

**Prompt.** In `public/engine/sprites.js`, `newVarro(spec)` gates the wide stance (`varroStance`, the lower crouch, the guard and the arm-length cap). Separate the stance from the New Varro comparison rig and use it for every murmillo-bodied fighter: shades, hunt enemies and rivals. Its guard is tuned only for gladius, spear and greatsword, so tune sword, axe, mace, hammer, maul, falx, glaive, flail, rapier, katar, sica, khopesh, trident and tidelance too. Keep the crest choice separate from the stance. Drawing only: `sim.js` stays as it is. Then retire the comparison rig if nothing needs it.

**Check.** View every melee weapon at rest, windup, contact, recovery and run in front, side and rear views. Hands stay on grips, forearms do not stretch, feet do not slide. Sim identity tests stay unchanged. Watch three bouts and one hunt at phone size.

#### [153 · Dress the back of the fighters](issues/153-dressed-backs.md)

**Melee fighters from behind.** From behind, melee fighters are a bare, featureless torso with bare buttocks, because the loincloth is drawn only at the front. The nearer fighter is often seen from behind.

Impact 4 of 5, about 5k tokens, score 8.0.

**Prompt.** In the hips part of `championFigure` in `public/engine/sprites.js`, draw a rear cloth panel in the team color that hangs from the belt and swings with the stride. Add a crossed leather harness and clearer shoulder blades and spine in the varro rear branch of the torso. Fade between front and rear detail near side-on instead of switching at one angle. Armor with its own `hips` or `torso` drawing must still cover these.

**Check.** Check rear, rear three-quarter and side views for bare, leather, pelt, plate and mail, on a shade and the Forge Thrall, Garden Reaper and Pit Champion. No bare skin below the belt at the back in idle, run, lunge or fall.

#### [154 · Redraw the crested helmet from the side and back](issues/154-crested-helmet.md)

**The Pit Champion, Varro and eight hunt enemies.** From the front it is a great gladiator helmet. From the side and back, the dome is a plain circle over a wide brim, so it looks like a sun hat. Nine of the 19 hunt enemies wear it.

Impact 3 of 5, about 6k tokens, score 5.0.

**Prompt.** In `murmilloHead` in `public/engine/sprites.js`, the dome is a fixed circle with a highlight that never turns. Shape it as a skull-hugging bowl with a brow ridge that turns with the facing, narrow the brim at the sides, and drop a clear neck guard at the back. Show the face plate in profile, with its edge and grille, when side-on. Join the crest to the bowl along its length. Keep the front view and the crest colors as they are. Do this before issue 083, so the new enemy heads build on it.

**Check.** Compare 16 facings at 46 and 105 pixels per unit, standing, staggered and fallen. As a flat silhouette, the side view must show which way the fighter looks.

#### [155 · Show the weapon’s metal in the arena](issues/155-weapon-metals.md)

**Weapons in the arena.** A level 95 sword looks exactly like the first Bronze one. Players spend the whole game chasing better metal and never see it in a fight.

Impact 4 of 5, about 10k tokens, score 4.0.

**Prompt.** `weaponTier` (1–8) already reaches `Sprites.get`, but only the rapier, longbow and heavy crossbow use it, and only as field or gilded. In `public/engine/sprites.js`, define eight metal palettes (blade, edge, shadow, fitting) that match the item paintings, and pass one through `weapon()` and `championGear`. From Ember-forged up, add one detail visible at arena size, such as a glowing fuller or inlaid guard. Apply the same metal to shield rims. Put the tier in the cache key only for weapons that use it. Leave the unique weapons in `questGear` alone. Share the palette table with issues 081 and 084.

**Check.** Put all eight metals side by side for sword, spear, maul and bow at phone size: neighbors must differ. Check the spare weapon on the back too. Compare cached sprites and bake time in a hunt before and after.

#### [156 · Rest a staggered fighter’s weapon on the sand](issues/156-staggered-weapon.md)

**Staggered fighters.** When a fighter staggers, the weapon arm drops and the blade goes straight through the floor. That happens about four times a bout, at the moment you most want to look.

Impact 3 of 5, about 3k tokens, score 10.0.

**Prompt.** In `rig()` in `public/engine/sprites.js`, the stagger pose sets a steep downward pitch without checking the floor. When `p.droop` is set, use `weaponLength` to find the tip’s height. If it is below the sand, tilt `j.aim` up until the tip rests just above it, and keep its length. A flail’s head and chain should lie on the floor, and a bow should hang without its limb sinking.

**Check.** Stagger a fighter with every weapon in 16 facings. The computed tip height is never below zero. The fall that follows must not jump.

### The fight

#### [157 · Lift the shadow over phone fights](issues/157-phone-edge-shadow.md)

**Every arena on a phone held upright.** On a tall phone screen the soft edge shadow becomes a hard oval that blacks out the crowd, the lower floor and some damage numbers. All three browser engines draw it the same way.

Impact 4 of 5, about 2k tokens, score 20.0.

**Prompt.** `paintFrame` in `public/engine/render.js` builds the shadow from the height for its inner radius (h × .38) and the width for its outer radius (w × .64). In portrait they nearly meet, and above a height of 1.68 times the width they swap, which darkens the fight itself. Derive both from the canvas shape so the inner radius always stays well inside the outer one. Keep the desktop picture as it is.

**Check.** Compare 16:9, 1.1, 1.32, 1.4, 1.51, 1.57 and 2.0 height-to-width on all three maps. Fighters and damage numbers are never darkened, and the fade has no visible edge.

#### [158 · Match the life bars to the fighters](issues/158-life-bar-colors.md)

**Hunt.** On Hunt, the shade fights in red and the enemy in blue, but the life bars right below use the opposite colors. New players will follow the wrong fighter.

Impact 3 of 5, about 2k tokens, score 15.0.

**Prompt.** In `ui/style.css`, `.bar i` is blue by default and `.foe .bar i` is red, while the arena and `.fight-side` draw team 0 red and team 1 blue. Give the Hunt duel bars the arena’s colors. Check every other use of `.bar` first, so XP, skill and Catacombs bars do not change by accident.

**Check.** Compare Hunt, full screen, Watch a kill, the Gloam, the Pit and the Catacombs at 375 and 1280 px. The same fighter has the same color everywhere.

#### [159 · Make blows land in the live hunt](issues/159-live-hunt-impacts.md)

**The live hunt.** Watched bouts freeze for a split second on heavy and critical blows, which gives them weight. The live hunt, the fight players see most, skips that, so the same blows feel light.

Impact 4 of 5, about 5k tokens, score 8.0.

**Prompt.** The pauses live in `useBout` in `fight/FightView.tsx`. `fight/HuntFight.tsx` has none, because its clock follows the kill timer. Move the pause rules into one shared helper and use it in both. In the hunt, hold the picture for the pause, then catch up over the next moments with a small speed-up. The kill must still land exactly when the save says so. Skip pauses with reduced motion and when the bout is far behind.

**Check.** Watch ten kills at levels 6, 45 and 85. The death matches the kill counter within a frame or two, and pauses never pile up. Test a hidden tab, a target switch and full screen. Add a test for the catch-up timing.

#### [160 · Show the fighter hidden behind the other](issues/160-outline-hidden-fighter.md)

**Fighters lined up top to bottom.** In 29% of melee hits, the fighters are lined up top to bottom and the nearer one covers the other. You see an effect but not who did what.

Impact 3 of 5, about 4k tokens, score 7.5.

**Prompt.** The Catacombs already solve this: `covers()` and `outline()` in `public/engine/render.js` fade a creature in front of the champion and draw a bright outline. Extend it to ordinary bouts. When one fighter hides most of the other, draw the hidden one’s outline in their team color. Fade the front fighter only slightly, so they stay solid. Ease it in and out, so it never flickers while they circle. In 2v2, apply it per pair.

**Check.** Watch sword against rapier and greatsword against spear at half speed on all maps. You can always point to both weapons. Check the added draw time at phone size.

#### [161 · Cut the dead time after a dash](issues/161-dead-time-after-dash.md)

**Bouts from the first dash on.** The first dash, around level 17 for an ordinary build, slows the fight down. Without a dash there is almost no dead time. With one, two greatswords spend half the bout circling at a distance.

Impact 5 of 5, about 10k tokens, score 5.0.

**Prompt.** Start in `public/engine/sim.js` with `tryEvade`, the approach dash and the spacing that follows. Measure first: for each gap over 2.5 s, log what began it and what each fighter was doing. Then make a dash lead to action. Give the dodger a short window to counter, make a fighter whose heavy blow missed recover in reach more often, and shorten the walk back in. Do not simply remove dodges. A dash should feel like the start of the next exchange. Update `docs/mechanics.md` and the Encyclopedia.

**Check.** Repeat the measurement at levels 12, 20 and 50. Dead time falls below 15% for greatswords and 10% for the rest. Every weapon stays inside the 30–70% band in `arena-balance.test.ts`, and median bout length stays between 15 and 30 s.

#### [162 · Turn the fight side-on to the camera](issues/162-side-on-fights.md)

**Melee movement.** Swings, lunges and staggers read best from the side, yet only 31% of melee hits happen clearly side by side. This fixes the cause of the overlap. Proposal 160 only softens it.

Impact 4 of 5, about 12k tokens, score 3.3.

**Prompt.** In the movement choices in `public/engine/sim.js`, add a mild preference when melee fighters circle or re-engage: of two equally good directions, take the one that brings them side by side on screen and away from tall stone. It must never cost a fighter reach, safety or an opening. Do it after 161, since both change how fighters move and need a new baseline. If it shifts balance, stop and keep 160 alone.

**Check.** Over 450 seeded melee bouts, stacked hits fall from 29% to under 15%, with win rates within three points of the baseline. Movement still looks natural at half speed, with no sliding or orbiting.

#### [163 · Stop long weapons at the body](issues/163-long-weapons-stop.md)

**Spears, tridents, tide lances and rapiers up close.** Up close, a spear passes right through the opponent even before the thrust begins. 13% of melee hits land at that distance.

Impact 3 of 5, about 6k tokens, score 5.0.

**Prompt.** `animation()` in `public/engine/render.js` picks the shortened thrust from `thrustReach` only once the blow is released, so idle, run and windup still draw the full shaft. Choose the grip from the distance to the nearest enemy in front for those poses too: slide spear, trident and tide lance back through the hands, and raise a rapier’s point past the shoulder. Use two or three steps with a little delay between them, so the grip does not flicker and the sprite cache stays small.

**Check.** Pose two fighters at 0.4, 0.7 and 1.0 of reach with every long weapon. The shaft never comes out of the target’s back. Watch a spear mirror at half speed, and compare the number of baked sprites.

#### [164 · Fade the pillar’s flame with the pillar](issues/164-fade-pillar-flame.md)

**The Elysian Garden’s center pillar.** In the Elysian Garden, the center pillar turns see-through when a fighter stands behind it. Its flame does not, so it sits right on their face.

Impact 2 of 5, about 2k tokens, score 10.0.

**Prompt.** In `draw()` in `public/engine/render.js`, `ctx.globalAlpha` goes back to 1 before `piece.live?.()` draws the flame. Pass the fade on to `sacredFlame` and lower the flame’s strength while it hides someone. `flames()` may set its own alpha, so multiply instead of overwriting. Ease the pillar and the flame together. Hearth fires use the same hook and must keep their full strength when nobody is behind them.

**Check.** Walk a fighter behind the center pillar at 375 and 1280 px. The face is readable, the flame returns smoothly, and the forge hearths look unchanged.

## December 24, 2026: builds and browsers

A playtest of the production build at `71dfecb` with eight simulated shades, looking for what only some builds, levels or browsers run
into. Each finding has an issue with the full prompt: what happens, what to do, what to watch out for and when it is done.

### Findings by score

Impact runs from 1 to 5. Effort is S up to 2k tokens, M up to 6k. Score is impact per 10k tokens.

| Finding | Impact | Effort | Score | Prompt |
| --- | --- | --- | --- | --- |
| A lost Tollkeeper duel replays the same loss and keeps some builds out of the Forge | 5 | S, 2k | 25.0 | [143](issues/143-tollkeeper-retry.md) |
| Gear reads “+100% kills/hr” on a risky hunt when the real gain is a few percent | 3 | S, 2k | 15.0 | [147](issues/147-false-gain-labels.md) |
| Up to 300 raids a day at high level, where the design expects one | 4 | M, 4k | 10.0 | [145](issues/145-raids-a-day.md) |
| A long name pushes numbers off phone screens | 2 | S, 2k | 10.0 | [148](issues/148-long-names-on-phones.md) |
| The anvil forgets the chosen metal | 2 | S, 2k | 10.0 | [149](issues/149-forge-remembers-metal.md) |
| Two open tabs overwrite each other’s progress | 4 | M, 6k | 6.7 | [144](issues/144-two-tabs-one-save.md) |
| The game freezes on return at high level (after 145) | 3 | M, 6k | 5.0 | [146](issues/146-return-without-freezing.md) |

### What was covered

| Shade | Build |
| --- | --- |
| Level 6 | Sword and round shield |
| Level 22 | Repeating bow and buckler |
| Level 38 | Staff, codex and robes |
| Level 52 | Tank with mace and tower shield, 24-letter name |
| Level 60 | Hybrid with sword and secondary bow |
| Level 70 | War maul |
| Level 90 | Mage with a full Pack |
| Level 100 | Sword and scutum, all quests done |

- **Screens.** Every Lanternfall screen and Workshop station at 375 × 812 and 1280 × 800. Chromium ran seven of the shades in full; the hybrid’s
  results were lost when the disk filled up. Firefox ran the tank, WebKit the level 90 mage. WebKit also ran the tank at 320 × 568 and
  812 × 375. No console errors or broken images.
- **Played.** A paid Flooded Stair run to the Gate Hound, a Gloam attack left halfway and reloaded, three Tollkeeper duels and the start of a
  new shade, all in WebKit. A 1v1 Fight Sim bout ran to the end in Firefox and WebKit, and a 2v2 in Firefox.
- **Rules.** Eight builds from level 5 to 100 on every hunt. Defence is well balanced: with the same weapon, putting 0% to 45% of the points in it
  mostly changes the best XP an hour by under 15%. The hybrid earns about half of what the others do, which [issue 044](issues/044-hybrid-and-set-bonuses.md) covers, and
  the falx leads, which [issue 029](issues/029-balance-idle-hunt-weapons.md) covers.
- **Not covered.** Real phones, the service worker and offline play, the Fight Sim in Chromium, and a Pit wager played to its payout. The 2v2
  ran at 9 frames a second in headless Firefox while the Mac was overloaded, so it says nothing about real speed.

## December 24, 2026: screens and art

I played the local production preview in Chrome with separate saves at **375 × 812** (touch emulation) and **1280 × 900** (desktop). The player profiles below are simulated. I used a local copy of the game because macOS had offloaded files. All tracked game files matched the Git index apart from the working copy of the arena renderer, which I included along with the current changelog.

| Player | What I tried at both sizes |
| --- | --- |
| New shade | Created Aelia and Rufus, changed appearance, started a Restless Shade hunt, watched a kill, trained a stat, equipped the first sword, inspected an enemy and followed a locked Workshop station to Quests. |
| Returning archer | Loaded Cassia at level 28 after eight hours hunting Bone Archers. Checked the away report and raids, cooked fish, selected rations, restarted the hunt and watched a free Pit bout. |
| Veteran mage | Loaded a level 90 Garden save. Inspected enemy drops, completed A Glimpse of the Living Sky, inspected a unique and its signature, opened rival gear and ranks, took a Slayer task, entered a paid Catacomb run and searched the Encyclopedia. Used separate saves for the Forge and Garden boss challenges. |
| Arena player | Ran the Drowned Temple duel with seed 7 through victory at 2×. Original Varro won with 55 life at both sizes. Practiced the Flooded Stair with level 60 Livia, previewed a door, fought a room and walked out. |

The 287 tests passed. Type checking and the production build passed in the local copy. The final browser runs reported no console errors or failed image loads. The travel buttons overlapped inside the map even though the page itself fit the viewport. The art review found reused illustrations, missing variants and places where the game could show more of the existing artwork.

### How to use these prompts

Each numbered heading links to its issue. Run the corresponding scenario at both sizes. Check keyboard focus, touch targets, text wrapping and the browser console. For paintings, match the Chronicle’s weathered materials, deep shadows and strong silhouettes. Keep faces and focal objects inside the square crop. Reserve the brightest daylight for a brief glimpse of the living world. Use local assets and verify offline loading. When a prompt calls for a new open and completed image, use the existing quest state rather than a new save field.

The [bottom navigation](issues/113-bottom-bar-and-side-menu.md), [live hunt](issues/114-live-hunt-stays-open.md), [drop tracking](issues/115-track-a-drop.md), [victory pose](issues/078-victory-pose.md) and [shared enemy bodies](issues/083-distinct-looks-for-the-shared-body-enemies.md) already have issues. The new prompts below address separate findings.

## Playing and finding your way

### [120 · Make Show find the active story chapter](issues/120-story-show.md)

**Hunt and What next.** With the earlier errands complete, I tapped Show for the Slag Marshal at 1280 px and the Gatekeeper at 375 px. The page stayed at scroll position zero. The targets were 1,706 and 1,928 px below the top respectively.

**Prompt.** Fix `ui/NextSteps.tsx` and `ui/Story.tsx`. The active card uses `.story-chapter`, while `.ember-chapter` belongs to the completed panel. Give the active Crossing or story card a stable target keyed by the quest step, and move focus and scroll to its heading below the sticky bar. Preserve the separate Travel action for a different location. Respect reduced motion.

**Check.** Check Sound the landing, a delivery and both boss challenges with mouse, touch and keyboard. Show must reveal the matching objective and its action without claiming a reward or changing the hunt.

### [121 · Keep the three travel names inside their columns](issues/121-travel-labels.md)

**Hunt and the descent map.** At 375 px the Drowned Temple button ended at x=146 and Molten Forge started at x=138. The names ran together, and Elysian Garden grazed the right edge. The desktop layout fit.

**Prompt.** In `ui/Descent.tsx` and the descent styles, let `.stage-preview` wrap at spaces and let its parent shrink inside the grid. Align the names, gate descriptions and Travel buttons across columns. Keep the full location names, current-place marker and preview underline. Stack the controls if the text cannot fit at larger font sizes.

**Check.** Check 320, 375, 390, 600, 601 and 1280 px with locked and open destinations. Preview each place, return to the current one and travel once. Verify independent hit areas, visible focus, no clipping and no horizontal scrolling.

### [122 · Explain which meal feeds the current hunt](issues/122-ration-status.md)

**Workshop, Cooking and Hunt.** Cooking says the shade eats up to one meal per kill. The picker says once at the start. Cassia selected Ash minnow during an unfed Bone Archer hunt, then stopped and restarted. One of 20 meals was consumed at the new start.

**Prompt.** Use `rules/supplies.ts` and `rules/farm.ts` as the source for `ui/Hearth.tsx` and `ui/Hunt.tsx`. Show the active meal and its healing separately from the next selection. Explain that one meal covers the hunt, even across a target switch while fed. Use the same wording in the tour and Encyclopedia. Distinguish an exhausted stack from an active meal and show when a new selection will apply.

**Check.** Start unfed, choose a meal, stop and start again, then change food and switch target while fed. Confirm the original healing persists, the stock falls by one at the correct start and choosing eat nothing affects the next start. Check the last piece and an older save.

### [123 · Show the net change in obols after a return](issues/123-away-balance.md)

**While you were away.** The eight-hour report showed +6,245 obols. Cassia started with 55,000 and returned to 51,891. A net raid loss of 9,354 turned the hunt earnings into a loss of 3,109.

**Prompt.** In `ui/Grind.tsx` show signed net obols first, then the hunt, automatic sales and raids that explain it. Reconcile against the actual purse delta across `state/store.ts` catch-up and report merges. Account for a risky run losing earlier earnings. Keep individual replays and the closest raid highlight, counting each raid only once.

**Check.** Reproduce the example, then test a raid-only return, a draw, a full Pack, a fall and two absences before dismissal. The displayed change must match the purse difference and the breakdown must sum to it. Check the summary before scrolling on a phone.

### [124 · Open the named quest from its shortcut](issues/124-quest-destinations.md)

**Hunt, the away report and the Quest Journal.** The level 90 journal was 7,563 px tall on mobile and 6,903 px on desktop. Seven turn-ins were ready. The Drowned Smith’s Blade shortcut opened the top of the journal, with the first ready button below the fold. A fresh shade could also follow The Anvil’s Due from locked Smithing before the apprenticeship appeared.

**Prompt.** Carry the stable quest ID from `rules/next.ts` and `rules/away.ts` into `ui/Quests.tsx`. Focus the matching heading after navigation and show its requirements. For a locked station, route to the first unmet prerequisite, such as Sound the landing before Smithing. Keep the target usable after a reload and restore the previous screen on Back. Use existing quest eligibility helpers.

**Check.** Try the first and last ready errands, a completed entry and a missing prerequisite. Verify the correct heading and action are visible, ordinary Quests navigation still starts at the top and the shortcut never spends items. Coordinate with issue 052.

### [125 · Keep the first sword lesson on track](issues/125-tour-first-sword.md)

**Guided tour and Pack.** Both new shades reached Arm your gladiator before the first kill. The Pack was empty and the only hint was Take me there. A few seconds later the sword arrived, and the hint changed to Equip.

**Prompt.** In `ui/Tutorial.tsx` distinguish a pending first kill from a missing weapon later in the game. Explain that the first Restless Shade kill grants a Bronze sword, show the live progress and switch to the existing Equip prompt as soon as it lands. If the hunt is stopped, offer a direct return to Hunt. Reserve the mining and smithing instructions for the recovery path.

**Check.** Advance quickly, wait for the first kill, equip the sword, then repeat with auto-equipping enabled and with the sword already sold. Verify the guide never directs a new player to a locked station or obscures the highlighted button.

### [126 · Match the risk guide to the hunt buttons](issues/126-hunt-guide.md)

**Encyclopedia and enemy details.** The Choose a hunt lesson says a target that takes all your life stays locked. The fresh shade could select Dare it against the Shade Reaver at 182% life and the Bone Archer at 311%. The Garden offered Risk it against the Pit Champion Archer at 156%.

**Prompt.** Reconcile the lesson and the Risky hunts entry in `ui/Encyclopedia.tsx` with `rules/farm.ts`, `ui/Hunt.tsx` and the Slayer requirements. Explain the difference between life spent per kill and the chance to fall, why both buttons are available, what is at stake and how to bank it. Use the live thresholds and actual button labels.

**Check.** Search for risky on both screens. Compare the guide to a safe hunt, a deadly target, a locked quarry and a fed hunt. Verify that the teaching example agrees with the enemy sheet and the current fall chance.

### [127 · List all deliveries in the Encyclopedia](issues/127-quest-requirements.md)

**Encyclopedia and Quest Journal.** Searching for A Glimpse of the Living Sky showed level 85 and the reward but omitted all four deliveries. A player looking ahead cannot tell which items to save.

**Prompt.** In `ui/Encyclopedia.tsx` build each errand’s requirements from `rules/errands.ts` using the same item names and quantities as Quests. Include the day gate, skill ranks, obols and reward where applicable. Make the delivery names searchable. Keep the list concise enough to scan at phone width.

**Check.** Search by quest name, Sapphire and the tier-six falx. Check that the Sky entry asks for 30 Nightglass slivers, 25 soul essence, a Styx-tempered falx and a Sapphire. Compare The Second Anvil and a weapon reward with their journal cards.

### [128 · Explain the payout before a wager](issues/128-pit-odds.md)

**Cinder Pit and watched bouts.** The Pit offered “Stake 140 on Morrow · wins 182” at ×1.30. The record tracks net winnings, and the boon effects appeared in the matchup after choosing Watch without a stake. On a phone the pre-bet cards only named the boons.

**Prompt.** In `ui/Pit.tsx` show the total returned and the profit separately using the same rounding as the settlement. Let a player inspect both boon effects before staking with a touch or keyboard control outside the side-selection buttons. Keep the trial odds, house cut, draw refund and free watch clear.

**Check.** For a 140 stake at ×1.30 show 182 returned and +42 profit. Check a loss, a draw, an unavailable side and a new pair. Opening a boon description must leave the selected side, stake and purse alone.

## Matchups and arena art

### [129 · Make the matchup resemble the chosen shade](issues/129-matchup-appearance.md)

**Watch a kill, Gloam and story duels.** Aelia was created with braided hair, then appeared as a short-haired man on the unarmed matchup. The arena showed her braid. The portrait sheet in `ui/Versus.tsx` selects one of six archetypes by equipment.

**Prompt.** Build a square, inward-facing portrait from the actual lineup appearance. Use the fighter artwork or a layered painted bust that respects skin, hair, headgear, armor and bare hands. Match the dark background and warm rim of `art/guide/versus.jpg`. Use the appearance captured with the bout for replays. Retain the archetype sheet as a fallback for older entries and unnamed fighters.

**Check.** Compare the creation preview, matchup and arena for a braided woman, a shaved nonbinary shade and a helmeted mage. Check a 2v2 with long names, the two team colors, and an older replay. The portrait must be ready before the automatic start and the Begin bout button must still work.

### [130 · Give each story boss a recognizable matchup portrait](issues/130-story-boss-portraits.md)

**The Last Crossing, The Last Ember and The Open Gate.** The Slag Marshal and Gatekeeper had the same scorched plate portrait, despite distinct paintings on their chapter cards. The Tollkeeper also resolves through a generic weapon portrait.

**Prompt.** Use the existing `art/chronicle` paintings as references for three individual square crops or new painted busts. The Tollkeeper reaches from beneath a wet hood, the Slag Marshal wears a slag-crusted helm above his maul, and the Gatekeeper carries a lantern-topped helm and glaive against moonlit bronze. Keep the face clear of the VS badge. Pass a stable visual identity from the story challenge to `Versus` instead of inferring it from a name.

**Check.** Open all three challenges and compare the chapter image, matchup, weapon caption and first arena frame. The ordinary Shade Reaver, Forge Thrall and Grave Warden must retain their own looks. Verify early Begin bout, timeout and retry.

### [131 · Carry the Marshal and Gatekeeper into the arena](issues/131-boss-silhouettes.md)

**Story boss sprites.** The Marshal entered in a blue crest with a pale hammer. The Gatekeeper used the ordinary Grave Warden body. Both lost their painted identities as the bout began.

**Prompt.** Extend the visual `enemyLook` path in `rules/build.ts`, `ui/Story.tsx` and `public/engine/sprites.js`. Give the Marshal a dark, crusted shoulder line, glowing visor slit and heavy squared maul. Give the Gatekeeper a tall lantern crown, flowing pall and crescent glaive. Preserve grip, reach, team cues and ground anchors. Keep the variants separate from the base enemies in the sprite cache. Coordinate with issue 036.

**Check.** Compare both bosses against their base enemies on the same map. Inspect front and rear facings, windup, contact, recovery and falls at phone scale. Verify that the two challenge seeds and combat results still match the original lineups.

## Quest paintings

### [132 · Paint the crack in the vault of hell](issues/132-living-sky.md)

**A Glimpse of the Living Sky.** The quest and Encyclopedia show the Last Ember brazier. The completed entry still shows the same fire after the player sees a blue sky and receives its shard.

**Prompt.** Paint `sky-active.jpg` and `sky.jpg` for `art/chronicle`. Frame the active scene from below the Garden’s black stone vault. A thread of blue light cuts the stone above two silent guards. In the completed scene, show the empty sky over the arena through that narrow opening, with a sliver of blue caught in the shade’s hand. Keep the opening too narrow to escape. Use `crossing/living-arena.jpg` for the light and `items/relic.sky.jpg` for the shard.

**Check.** Wire the open, completed and Encyclopedia views through the existing quest art mapping. Inspect the 66 px and 88 px crops, then turn in the quest and reload. The completed image should appear only after the reward.

### [133 · Paint the clerk and the grave obol](issues/133-unpaid-toll.md)

**The Unpaid Toll.** The quest borrows the Tollkeeper’s portrait from The other ferryman, although the clerk handles this transaction.

**Prompt.** Paint a square scene of a clerk at a wet stone counter with bronze scrap on one side and a single cold grave obol pinched above an open palm. Use river-green reflected light and the design of `items/relic.obol.jpg`. Keep the coin and gesture centered. Give the clerk a distinctive sleeve and a ledger so the scene reads as a transaction.

**Check.** Inspect the level 8 card and the completed entry beside The other ferryman in the Encyclopedia. The two encounters should be distinguishable at thumbnail size.

### [134 · Paint the centurion’s empty ranks](issues/134-last-roll-call.md)

**The Last Roll Call.** The journal uses the Restless Warden painting for a drowned centurion calling the names of missing soldiers.

**Prompt.** Paint a cold dawn on the flooded steps. A centurion with a transverse crest holds a vine staff above a wax tablet. A line of empty spear sockets recedes into the water. Use `items/vitis.jpg` for the bronze-capped staff. For completion, bring the staff forward as the centurion strikes out the final name.

**Check.** Check the active and completed images against The Restless Warden and the Centurion’s vitis in the Pack. The crest and staff should read in both journal crops.

### [135 · Paint the sunken pay chest](issues/135-ferrymans-wages.md)

**The Ferryman’s Wages.** The River Contest painting accompanies a search for the ferry crews’ silver in a wrecked thrall barge.

**Prompt.** Paint a broken barge in the Molten Forge, with a chain leading down into black water and a silver chest caught under the ribs of the hull. Let the furnace reflect off the water behind the chest. For completion, show the crew dividing the recovered silver, with the oldest coin in the foreground. Match `items/relic.silver.jpg`.

**Check.** Compare the two quest cards at 45 and the reward after turn-in. The wreck and the silver must remain legible at 66 px.

### [136 · Paint the lightning strike on the terrace](issues/136-garden-storm.md)

**The Storm Above the Garden.** The Lantern Rite illustration stands in for a storm striking a stone in the Garden.

**Prompt.** Paint a single white-blue bolt hitting a split stone on the highest olive terrace. Use the Garden’s violet palette and a faint metal tip buried in the crack. In the completed image, show the Stormcaller’s rod drawn free, the lightning receding and the stone still smoking. Match `items/stormrod.jpg`.

**Check.** Compare the level 62 quest, the Lantern Rite and the finished rod. Verify the storm reads at thumbnail size and the active art keeps the discovery concealed.

### [137 · Paint Charon’s ledger and bow](issues/137-charons-ledger.md)

**Charon’s Due.** The quest uses the Infernal Gate painting. Its story turns on a debt recorded in a ledger and the loan of a bow.

**Prompt.** Paint a ferryman’s hand holding open a ledger of unpaid crossings under a hooded lamp. A bow hangs in shadow behind the book. Follow `items/charonsdue.jpg` for its silhouette. For completion, show the closed ledger and the bow being passed across the counter. Use worn leather and damp brass with no generated lettering.

**Check.** Check the level 75 card in Quests and the Encyclopedia, then inspect the completed entry and the weapon in the Pack. The open book and the bow should be distinct at a glance.

## Catacombs, Pit and equipment art

### [138 · Illustrate the three Catacomb entrances](issues/138-dungeon-entrances.md)

**Practice and Lanternfall Catacombs.** The dungeon choices use names and room counts on plain panels. Both modes share one general Catacombs illustration elsewhere.

**Prompt.** Create three wide painted scenes under `art/guide`. The Flooded Stair descends through teal water past three chained hound heads carved in stone. The Furnace Galleries show orange vents and a hammer above a deep slag pit. The Pale Descent winds under a cold lantern and moonlit olive branches. Match the three stage palettes. Leave quiet space for the names and use the same picture by dungeon ID in both selectors.

**Check.** Compare locked, open and cleared choices in `ui/catacombs/Practice.tsx` and `Lanternfall.tsx`. Keep room counts, costs, rewards and the selected state readable. Check that the player can choose a dungeon and descend without extra scrolling on a phone.

### [139 · Give every Catacomb boon its own emblem](issues/139-boon-art.md)

**Take a boon and held boons.** The desktop reward screen showed three small line icons and a large empty area. On mobile, Ember Stride, Heavy Hand and Storm Chain used the same general icon style as unrelated controls.

**Prompt.** Paint twelve small square emblems on dark stone. Use a weighted fist for Heavy Hand, cracked granite for Stone Skin, a long breath of green mist for Long Breath, a mended tomb seal for Grave Mending, a split giant’s crown for Giant’s Bane and a ferryman’s coin for Favor. Use a burning footprint, three linked bolts, a red droplet, an ash shield, a broken red helm and a wind-cut sandal for Ember Stride, Storm Chain, Blood Thirst, Ash Ward, Red Fury and Swift Shade respectively. Match `BOONS` colors and use `BoonId` keys.

**Check.** Use the emblems on `BoonPick` and preserve the readable compact indicators in `bits.tsx`. Check all ranks, a repeated boon upgrade and a paid run with Favor. Keep the name, effect, rank and whole-card tap target clear without color alone.

### [140 · Bring the painted Forge into the Cinder Pit](issues/140-pit-art.md)

**Cinder Pit.** The menu uses `art/guide/cinder-pit.jpg`. Inside, the header shows a flat flame and silhouettes. The two sides show names and gear in text only.

**Prompt.** Use the existing painting for a wide, darkened header crop. Frame two chained gladiators across the central fire and keep the heading legible. If the crop loses them, paint a wider version with the same composition. Add small fighter previews from the current card’s lineup using `FighterPortrait`. Keep the two sides visually distinct and the odds aligned.

**Check.** Change pairs, pick either side and open a free bout. Check that the gear and team colors match the lineup, that long names wrap, and that both odds and the stake remain usable on a 375 px phone.

### [141 · Paint the missing common metal variants](issues/141-item-metal-art.md)

**Pack, Sutler, Workshop and enemy drops.** A full item page exposes the same base painting with a color filter for many metals. The art inventory has exact Iron and Grave-steel variants for the sword, buckler and plate, while other common weapons rely on shared paintings.

**Prompt.** Start with Iron and Grave-steel spear, axe, mace, bow and staff. Use each original silhouette, matching the field of view of `sword@2.jpg` and `sword@3.jpg`. Give iron a brushed edge and dark rivets. Give grave-steel a cold blue edge and pale engraved bands. Keep wood, cord and leather in their natural colors. Follow `ui/ItemView.tsx` exact-key precedence and retain the existing fallback for other tiers.

**Check.** Inspect the 24 px Hunt drop, Pack tile and large item view side by side. Check normal, reinforced, enchanted and socketed keys. Verify the named reward paintings and gilded weapons keep their identifying details.

---

## December 3 art pass

The December 3 art pass addressed the audit below. Hunt and the Quest Journal have new artwork for five open objectives, with the feast, the discovered hammer and the lit brazier appearing after their story beats. The Second Anvil has its own painting. The Tollkeeper, four Slayer quarry and eight named rewards have distinct arena art.

The Pack now uses paintings for all eight scrap materials and three gems. Sword, buckler and plate gained separate Iron and Grave-steel paintings. Existing named reward paintings represent their original materials. Other gear and metal combinations use a material finish on the shared painting. Three new Workshop banners cover Mining, Fishing and Enchanting.

### Original audit

At `4d44e19`, all 15 illustrated quest entries had an image, and all 47 equipment types had a base painting. The audit identified mood mismatches and artwork shared across different characters or materials.

### Quest art and mood

| Priority | Where | Art task |
| --- | --- | --- |
| High | Quest Journal · The Gaoler’s Supper | Paint an active-quest image to replace the current feast on the open card. [The existing painting](idle/src/ui/art/chronicle/supper.jpg) shows the Gaoler raising a cup over a full spread, while the quest opens with a burned meal and a deadline. Show the cell cook, a scorched pan and the Gaoler’s shadow at the bars. The raised cup fits the completed entry. |
| High | Hunt and Quest Journal · Sound the landing | The [three waiting shades](idle/src/ui/art/chronicle/landing.jpg) establish the ferry landing, but the threat is easy to miss. Frame the underside of the steps, with ripples at the source of the knocks and the gangplank still raised. |
| High | Hunt · The Last Ember | The [brazier painting](idle/src/ui/art/chronicle/last-ember.jpg) has a visible glow before the player lights it. Paint a cold, ash-filled brazier for the open quest. Save the glow for the completed state. |
| Medium | Quest Journal · Beneath the Seventh Seam | The [hammer in the opened seam](idle/src/ui/art/chronicle/seam.jpg) reveals the discovery before the player breaks through. Paint an intact obsidian face with one narrow glowing crack and signs of something striking from within. Save the hammer reveal for completion. |
| Medium | Quest Journal · The Drowned Smith’s Blade | The [upright blade at the waterline](idle/src/ui/art/chronicle/blade.jpg) reads like a recovered relic. Show it below the black water, or show the ghost smith staring down at where it lies. Keep the scene mournful. |

Use the [Tollkeeper](idle/src/ui/art/chronicle/tollkeeper.jpg), [Restless Warden](idle/src/ui/art/chronicle/warden.jpg) and [Glutton](idle/src/ui/art/chronicle/glutton.jpg) as references for dread, exhaustion and menace. The [first Glimpse](idle/src/ui/art/crossing/living-arena.jpg) earns its warm daylight through the memory of the living arena. Keep that scene bittersweet and reserve the brightest light for moments like it. Match each new illustration to the story beat on the card, including whether the threat is still present or the task has been resolved.

### Missing or shared artwork

| Priority | Where | Art task |
| --- | --- | --- |
| High | Hunt · The Tollkeeper bout | Create a distinct arena silhouette that matches his quest portrait. The bout currently renames the Shade Reaver and uses its fighter kit. Carry over the sodden hood and stooped posture, with the equipped weapon and shield readable at arena scale. |
| High | Hunt and Slayer · Slayer quarry | Give the Mire Lurker, Cinder Husk, Pale Banshee and Chained Gaoler distinct looks. They currently use the Huntress, Breaker, Frost Mage and Executioner kits respectively. Use river weeds and a trident, cracked slag armor, a pale ragged outline, and a chain-heavy silhouette with a flail and tower shield. Use the same identifying details in the Hunt portraits and bouts. |
| Medium | Pack, Sutler, Workshop and loot previews · equipment metals | Paint missing material variants, starting with common Iron and Grave-steel weapons, bucklers and plate, then the named quest and Slayer rewards at the tiers where they first appear. The only exact above-Bronze paintings are Obsidian rapier, longbow and heavy crossbow. The rest reuse a base image, with higher tiers of those three also able to reuse Obsidian. Use the [ore paintings](idle/src/ui/art/chronicle) as material references. Keep each weapon’s silhouette and framing steady across tiers. |
| Medium | Pack and Workshop · scrap | Use the existing Bronze scrap painting and paint matching pieces for the other seven materials. Pack entries currently show the same ore chunks as Mining, even for salvaged gear. Keep the colors aligned with their matching ore and gear. [Bronze scrap reference](idle/src/ui/art/items/scrap.1.jpg) |
| Medium | Arena · quest and Slayer weapons | Create visible silhouettes for the Boilerman’s cleaver, Widow’s edge, Ferryman’s gaff, Warden’s pike, Seam-breaker, Glutton’s fang, Barbed lash and Mourning bow. Their inventory paintings exist, while the arena draws their base weapon shapes. Use the item paintings as the design references. |
| Low | Pack and Workshop · socket gems | Paint Ruby, Sapphire and Onyx in the same still-life style as the [battle gear](idle/src/ui/art/items/sword@1.jpg). They currently use the same flat diamond shape with different colors. Give each a distinct cut or highlight so Onyx reads at thumbnail size. |
| Low | Workshop · Mining, Fishing and Enchanting headers | Paint wide station views to match the [Smithing](idle/src/ui/art/guide/workshop-smithing.jpg) and [Cooking](idle/src/ui/art/guide/workshop-cooking.jpg) headers. The three stations currently enlarge square Chronicle art. Carry the pick, hook and lantern motifs into scenes that read at both banner and tile crops. |

### Visual consistency

- Use the [Chronicle paintings](idle/src/ui/art/chronicle) for story cards and the [Drowned Temple](idle/src/ui/art/stages/temple.jpg), [Molten Forge](idle/src/ui/art/stages/forge.jpg) and [Elysian Garden](idle/src/ui/art/stages/garden.jpg) for each location’s palette. Carry flooded teal stone, orange slag and cold violet moonlight into related scenes so the same place is recognizable across the game.
- Keep quest art painterly, with weathered materials, deep shadows and a clear point of focus. Put the key face, object or threat far enough inside the frame to survive the square Journal thumbnail and the wider Hunt crop. Use restrained warmth for relief and practical scenes such as cooking. Use uneasy lighting, posture and framing for danger or grief.
- Keep inventory art to one well-lit object against a dark background. Use the same object silhouette and material cues in the arena, where broader outlines and simpler details help it read at fighting distance.
- Check new art in its actual phone and desktop crops. Verify that quest captions remain readable over the image, that item materials are distinguishable at thumbnail size, and that enemies can be recognized by silhouette in the arena.
